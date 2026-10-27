# API and behavioral audit for backend 1.4

Read-only source inspection on 2026-10-27. This document records source and test assertions; it does not claim that any tests were executed. No source repository was edited.

## Scope and contract decisions

The source OpenAPI has 125 HTTP operations. Existing public `identity` routes can remain while the implementation module becomes `users`. Existing public `commands`, `itemId`, `checklistItemId`, `receipt`, operation IDs and event names are compatibility boundaries; keep them even if internal operations use clearer business verbs. A task owns a checklist collection, and each independently executable row is a checklist entry. There is no separate checklist-header table.

Exclude the four `/projects/{projectId}/schedule/import/*` POST endpoints and all source scheduling/imports code, test scenarios and workbook dependencies. `src/tasks/collaboration/dtos/collaboration.dto.ts` currently permits `views/dashboard`; remove this value and dashboard implementation. Retain task tree/board reads and derived operational progress. Schedule Gantt output is operational scheduling; it must not become a reporting module. There is no separate reporting module in AppModule. Keep audit/activity and history infrastructure because these support authorization and meaningful lifecycles.

## Acceptance-to-API map

| Scenario                                                  | API family                                                                                  | Existing decisive tests/source                                                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1. Single-use tokens and session revocation               | `/identity/accounts/*`, `/identity/sessions/*`                                              | `src/identity/identity.integration.spec.ts`; `test/session-bootstrap.integration.spec.ts`; token crypto/session rules tests   |
| 2. Membership/default initialization and protected access | `/workspaces`, `/workspaces/{id}/projects`, project/workspace members/roles                 | membership and read-security integration suites; default role/status creation paths                                           |
| 3. Invitation recipient/replay/revocation                 | workspace/project invitations create/decide/revoke                                          | `src/notifications/invitations.integration.spec.ts`; role/member access code                                                  |
| 4. Atomic creation/assignment/dependencies/retries        | project tasks, assignees, checklist, task-packages, branch                                  | `test/create-task.integration.spec.ts`, `test/package.integration.spec.ts`, `test/membership-identifiers.integration.spec.ts` |
| 5. Submission and current-reportee decision               | checklist commands/history/review-notes                                                     | `test/workflow.integration.spec.ts`, checklist transition unit tests, HTTP full review/reopen flow                            |
| 6. Reportee-only reopening and immutable acceptance       | checklist commands REOPEN and task reopen                                                   | workflow, live-ownership and board-capabilities tests                                                                         |
| 7. Count children/branches once                           | task detail/list, views/tree and views/board                                                | `src/tasks/rules/progress-rollup.spec.ts`, branch concurrency integration case                                                |
| 8. Valid scheduling or atomic rollback                    | schedule planning/calendar/dependencies/overrides/runs                                      | scheduling integration suite excluding import cases; calculate-schedule pure tests                                            |
| 9. Specialist review and reportee resolution              | change-request create/read/commands/messages/files                                          | `src/change-requests/change-requests.integration.spec.ts`, transition unit tests                                              |
| 10. Exact evidence versions/current content access        | task document definitions/revisions/files/references/content/tombstones; submission history | document/read-security/package/change-request and naming-migration integration tests                                          |

Supporting notification list/summary/update/SSE endpoints and worker retain current access checks and separate log-only/security events from human inbox notifications. Health remains supporting infrastructure.

## Critical invariants during the ORM/HTTP port

1. Services own transactions. Every operation/query that participates receives the transaction-scoped TypeORM EntityManager; never get a global repository midway. Existing project advisory transaction locks use hashtextextended('project:' + id, 0). Identity lock uses identity advisory lock then users row FOR UPDATE. Preserve lock order, current membership checks and offboarding serialization.
2. Saved retry result lookup occurs after current visibility validation and before fresh expectedRevision rejection. Key includes project, actor, operationName, scope, task/checklist identity and idempotencyKey. Different input hash conflicts. Preserve canonical request hashing: recursively sorted object keys, undefined fields omitted, array order retained. Saved result is historical; return current authorized state separately. Database uniqueness must still reject racing duplicates.
3. Login failure counters and refresh-reuse revocation intentionally commit before the service throws its DomainError. Current code returns the error value from the transaction and throws after commit. Throwing inside a newly ported transaction would roll back lockout/revocation and break security.
4. Auth guards verify live session/user generation/revocation, not merely JWT signature. Refresh locks user then session; reuse of any previously signed refresh credential revokes the session. Password reset single-use consumption and all-session revocation are atomic.
5. Bootstrap is read-only and never rotates/revokes a stale cookie. It requires exact Origin and both refresh/csrf cookies. Refresh requires exact Origin and timing-safe x-csrf-token versus csrf cookie comparison. Cookie path `/identity/sessions`, SameSite strict, HttpOnly for both cookies, Secure in production, private no-store responses. Preserve all these when replacing Fastify cookie APIs with Express.
6. Checklist transitions only execute unbranched entries. Assignees MOVE/SUBMIT/WITHDRAW; current reportee ACCEPT/REJECT/REOPEN. Broad admin/read-all grants do not substitute for ownership. Legitimate assignee/reportee dual role can approve. SUBMIT from TODO is permitted without files/notes or date/dependency completion gate. Pending review requires explicit resolution; DONE requires explicit reportee reopening and previous accepted attempt remains unchanged.
7. `boardCapabilities` calls the exact transition evaluator for explanations. XState should become the authoritative pure transition policy used by both execution and capabilities, not a second policy beside the current switch. Keep state context/pending and accepted attempt predicates and explanatory DomainError codes. PLACE is only ordering and does not change lifecycle.
8. Change-request individual REVIEW does not resolve the request. Reportee resolves; assigned specialist reviewer reviews; conversation access is participant-based, not general project read access. Final requests require reportee reopen. Revision increments round and retains prior decisions. Approval must never mutate task/checklist completion.
9. Progress counts immediate executable entries and direct children with linked branches counted once, averages project roots, retains full precision internally, and includes hidden work before filtering exposed rows. Reopen can decrease ancestors. Do not persist task/project progress as writable columns.
10. Execution dependencies/planned dates produce identity-free advisories, not submit gates: UNFINISHED_PREDECESSOR, BEFORE_PLANNED_START, PLANNED_FINISH_PASSED, DEADLINE_RISK. Invalid scheduling graphs/manual date contradictions remain blocking and rollback previous current-run pointer and inputs. Immutable schedule input snapshots/results remain separate from current planning fields.
11. Document definition revisions, file versions, attempts, evidence and reviewer-note revisions are distinct. Evidence captures exact definition/file identities. Content reads recheck live access and tombstones; unavailable content must fail safely. Uploads occur before final SQL commit with reauthorization and compensation; SQL cannot roll back S3. Compensation checks both document and change-request references before deleting staged keys.

## Express and DTO migration hazards

- Replace Fastify request/reply types, cookie APIs, multipart streams, raw-response handling, SSE disconnect behavior and bootstrap hooks deliberately. Express middleware must create correlation context before parsing/guards; malformed JSON and URL failures must use safe normalized errors, not leak original values or SQL/provider diagnostics.
- Preserve all CORS methods GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS, exact web origin, credentials, Helmet behavior, body/file caps (2 MiB JSON, 25 files, 10 MiB per file, 2 MiB fields), cache/content disposition, stream failures and shutdown behavior.
- Existing DTOs use strict Zod objects. Enable whitelist plus forbidNonWhitelisted; class-validator decorators alone silently retain or strip unknown keys differently. Deliberately validate optional versus nullable. Use nested Type/ValidateNested for objects/arrays, reject ambiguous task-create aliases, preserve rich-text bounded recursion and class/union-specific conditional rules. Do not rely on implicit boolean transformation (`Boolean('false')` is true). Reproduce email trim/lowercase and blank rejection deliberately.
- Existing public action body names and errors are contract behavior. Keep integer/UUID/key/note limits, e.g. expectedRevision positive integer, idempotencyKey 8..200, optional note <=10000; checklist actions MOVE/SUBMIT/ACCEPT/REJECT/WITHDRAW/REOPEN/PLACE. Unit tests should exercise each DTO boundary and unknown nested fields.
- Existing task/filter and collaboration pagination defaults are offset 0, limit 30, max 100; Gantt uses default 50/max100 and offset max10000. Task offset max100000. New list DTOs should preserve existing accepted fields and add documented client-controlled limit/sort where missing. Inherited document/profile page DTOs expose offset only, change-request list offset only, session listing hardcodes 100. Audit all member/role/classification/invitation/history lists rather than assuming existing DTOs fulfill the new pagination request.
- OpenAPI response contracts are generated from source with Zod-sensitive scripts; do not keep a stale generated artifact and call the new DTO/API contract verified. Compare actual new HTTP payloads with the filtered source contract, including errors and nullable fields.

## Necessary test adaptation

Use only explicitly isolated disposable PostgreSQL/Redis; migration/schema guards must reject the normal application database. Existing tests instantiate Drizzle database and Fastify inject and therefore cannot be merely copied and claimed to cover TypeORM/Express. Port fixture construction to EntityManager and HTTP to supertest/real listener. Retain real concurrent tests and SQL failure injection. At minimum test: refresh/reset token concurrency; outsider/recipient identity; offboarding racing assignment; repeated task creation; accept-vs-withdraw race; reportee replacement racing acceptance; immutable accepted evidence; late outbox failure rollback; same-key/different-input conflict; schedule invalid result rollback; change-request round preservation; current access loss on streamed content and SSE.

Source assertions were inspected only. Functional coverage and operational readiness are separate: real email/private S3 credentials, real provider delivery, operational alerts/backups/deployment are not demonstrated by unit tests or copied configuration. Do not send mail or mutate buckets during verification without authorization.

## Full source OpenAPI operation inventory

The following inventory is copied from 1.3's docs/openapi.json and labels scope explicitly. It is a baseline, not a claim that 1.4 implements these routes.

- `GET /health/live` — support; operation ID `HealthController_live`.
- `GET /health/ready` — support; operation ID `HealthController_ready`.
- `POST /identity/sessions/validate-otp` — users; operation ID `OtpController_validate`.
- `PATCH /identity/sessions/two-factor` — users; operation ID `OtpController_configure`.
- `POST /identity/sessions/login` — users; operation ID `SessionController_login`.
- `POST /identity/sessions/bootstrap` — users; operation ID `SessionController_bootstrap`.
- `POST /identity/sessions/refresh` — users; operation ID `SessionController_refresh`.
- `POST /identity/sessions/logout` — users; operation ID `SessionController_logout`.
- `POST /identity/sessions/logout-all` — users; operation ID `SessionController_logoutAll`.
- `GET /identity/sessions` — users; operation ID `SessionController_list`.
- `DELETE /identity/sessions/{sessionId}` — users; operation ID `SessionController_revoke`.
- `POST /identity/sessions/reauthenticate` — users; operation ID `SessionController_reauthenticate`.
- `POST /identity/accounts/signup` — users; operation ID `AccountController_signup`.
- `POST /identity/accounts/verify-email` — users; operation ID `AccountController_verifyEmail`.
- `POST /identity/accounts/resend-verification` — users; operation ID `AccountController_resend`.
- `POST /identity/accounts/forgot-password` — users; operation ID `AccountController_forgotPassword`.
- `POST /identity/accounts/reset-password` — users; operation ID `AccountController_resetPassword`.
- `POST /identity/accounts/change-password` — users; operation ID `AccountController_changePassword`.
- `GET /identity/me` — users; operation ID `ProfileController_me`.
- `PATCH /identity/me` — users; operation ID `ProfileController_update`.
- `GET /identity/discovery/{workspaceId}` — users; operation ID `ProfileController_discovery`.
- `GET /identity/admin/users` — users; operation ID `ProfileController_users`.
- `GET /identity/admin/users/{userId}/offboarding` — users; operation ID `ProfileController_offboarding`.
- `PATCH /identity/admin/users/{userId}` — users; operation ID `ProfileController_setDisabled`.
- `POST /workspaces` — foundations; operation ID `WorkspacesController_create`.
- `GET /workspaces` — foundations; operation ID `WorkspacesController_list`.
- `GET /workspaces/{workspaceId}` — foundations; operation ID `WorkspacesController_detail`.
- `PATCH /workspaces/{workspaceId}` — foundations; operation ID `WorkspacesController_update`.
- `GET /workspaces/{workspaceId}/members` — foundations; operation ID `WorkspacesController_members`.
- `PATCH /workspaces/{workspaceId}/members/{userId}` — foundations; operation ID `WorkspacesController_member`.
- `POST /workspaces/{workspaceId}/ownership` — foundations; operation ID `WorkspacesMembersController_transferOwnership`.
- `POST /workspaces/{workspaceId}/roles` — foundations; operation ID `WorkspacesController_role`.
- `PATCH /workspaces/{workspaceId}/roles/{roleId}` — foundations; operation ID `WorkspacesController_updateRole`.
- `DELETE /workspaces/{workspaceId}/roles/{roleId}` — foundations; operation ID `WorkspacesController_removeRole`.
- `POST /workspaces/{workspaceId}/invitations` — foundations; operation ID `WorkspacesController_invite`.
- `POST /workspaces/invitations/decide` — foundations; operation ID `WorkspacesController_decide`.
- `POST /workspaces/{workspaceId}/invitations/{inviteId}/revoke` — foundations; operation ID `WorkspacesController_revoke`.
- `POST /workspaces/{workspaceId}/projects` — foundations; operation ID `ProjectsController_create`.
- `GET /workspaces/{workspaceId}/projects` — foundations; operation ID `ProjectsController_list`.
- `GET /projects/{projectId}` — tasks/scheduling; operation ID `ProjectsController_detail`.
- `PATCH /projects/{projectId}` — tasks/scheduling; operation ID `ProjectsController_update`.
- `GET /projects/{projectId}/members` — foundations; operation ID `ProjectsController_members`.
- `GET /projects/{projectId}/assignment-members` — tasks/scheduling; operation ID `ProjectsMembersController_assignmentMembers`.
- `PATCH /projects/{projectId}/members/{userId}` — foundations; operation ID `ProjectsController_member`.
- `POST /projects/{projectId}/ownership` — foundations; operation ID `ProjectsMembersController_transferOwnership`.
- `POST /projects/{projectId}/roles` — foundations; operation ID `ProjectsController_role`.
- `PATCH /projects/{projectId}/roles/{roleId}` — foundations; operation ID `ProjectsController_updateRole`.
- `DELETE /projects/{projectId}/roles/{roleId}` — foundations; operation ID `ProjectsController_removeRole`.
- `POST /projects/{projectId}/invitations` — foundations; operation ID `ProjectsController_invite`.
- `POST /projects/invitations/decide` — foundations; operation ID `ProjectsController_decide`.
- `POST /projects/{projectId}/invitations/{inviteId}/revoke` — foundations; operation ID `ProjectsController_revoke`.
- `GET /projects/{projectId}/classifications/{kind}` — foundations; operation ID `ConfigurationController_list`.
- `POST /projects/{projectId}/classifications/{kind}` — foundations; operation ID `ConfigurationController_create`.
- `PATCH /projects/{projectId}/classifications/{kind}/{id}` — foundations; operation ID `ConfigurationController_update`.
- `DELETE /projects/{projectId}/classifications/{kind}/{id}` — foundations; operation ID `ConfigurationController_remove`.
- `POST /projects/{projectId}/statuses` — foundations; operation ID `ConfigurationController_status`.
- `PATCH /projects/{projectId}/statuses/{id}` — foundations; operation ID `ConfigurationController_updateStatus`.
- `DELETE /projects/{projectId}/statuses/{id}` — foundations; operation ID `ConfigurationController_removeStatus`.
- `POST /projects/{projectId}/tasks` — tasks/scheduling; operation ID `WorkController_create`.
- `GET /projects/{projectId}/tasks` — tasks/scheduling; operation ID `WorkController_list`.
- `GET /projects/{projectId}/tasks/{taskId}` — tasks/scheduling; operation ID `WorkController_detail`.
- `PATCH /projects/{projectId}/tasks/{taskId}` — tasks/scheduling; operation ID `WorkController_edit`.
- `POST /projects/{projectId}/tasks/{taskId}/assignees` — tasks/scheduling; operation ID `WorkController_assign`.
- `POST /projects/{projectId}/tasks/{taskId}/reportee` — tasks/scheduling; operation ID `WorkController_reportee`.
- `POST /projects/{projectId}/tasks/{taskId}/checklist` — tasks/scheduling; operation ID `WorkController_checklist`.
- `POST /projects/{projectId}/checklist/{id}/branch` — tasks/scheduling; operation ID `StructureController_branch`.
- `POST /projects/{projectId}/tasks/{id}/move` — tasks/scheduling; operation ID `StructureController_move`.
- `POST /projects/{projectId}/tasks/{id}/delete` — tasks/scheduling; operation ID `StructureController_delete`.
- `POST /projects/{projectId}/tasks/{id}/remove-reportee` — tasks/scheduling; operation ID `StructureController_removeReportee`.
- `POST /projects/{projectId}/tasks/{id}/classifications` — foundations; operation ID `StructureController_classify`.
- `POST /projects/{projectId}/tasks/{id}/reopen` — tasks/scheduling; operation ID `StructureController_reopen`.
- `GET /projects/{projectId}/checklist/{itemId}/history` — tasks/scheduling; operation ID `ChecklistController_history`.
- `POST /projects/{projectId}/checklist/{itemId}/review-notes` — tasks/scheduling; operation ID `ChecklistController_note`.
- `PATCH /projects/{projectId}/checklist/{itemId}` — tasks/scheduling; operation ID `ChecklistController_edit`.
- `GET /projects/{projectId}/checklist/{itemId}/history/{submissionId}/{kind}` — tasks/scheduling; operation ID `ChecklistController_historyPage`.
- `POST /projects/{projectId}/checklist/{itemId}/commands` — tasks/scheduling; operation ID `WorkController_workflow`.
- `POST /projects/{projectId}/task-packages` — tasks/scheduling; operation ID `PackageController_create`.
- `GET /projects/{projectId}/views/{kind}` — tasks/scheduling; operation ID `CollaborationController_view`.
- `GET /projects/{projectId}/search` — tasks/scheduling; operation ID `CollaborationController_search`.
- `GET /projects/{projectId}/dependencies` — tasks/scheduling; operation ID `CollaborationController_dependencies`.
- `GET /projects/{projectId}/activity` — tasks/scheduling; operation ID `CollaborationController_activity`.
- `GET /projects/{projectId}/tasks/{taskId}/comments` — tasks/scheduling; operation ID `CollaborationController_comments`.
- `POST /projects/{projectId}/tasks/{taskId}/comments` — tasks/scheduling; operation ID `CollaborationController_comment`.
- `PATCH /projects/{projectId}/tasks/{taskId}/comments/{id}` — tasks/scheduling; operation ID `CollaborationController_edit`.
- `POST /projects/{projectId}/tasks/{taskId}/documents` — documents; operation ID `DocumentsController_define`.
- `GET /projects/{projectId}/tasks/{taskId}/documents` — documents; operation ID `DocumentsController_list`.
- `PATCH /projects/{projectId}/documents/{id}` — documents; operation ID `DocumentsController_revise`.
- `GET /projects/{projectId}/documents/{id}` — documents; operation ID `DocumentsController_history`.
- `DELETE /projects/{projectId}/documents/{id}` — documents; operation ID `DocumentsController_deleteDefinition`.
- `POST /projects/{projectId}/documents/{id}/references` — documents; operation ID `DocumentsController_reference`.
- `POST /projects/{projectId}/documents/{id}/files` — documents; operation ID `DocumentsController_upload`.
- `GET /projects/{projectId}/attachments/{id}/content` — documents; operation ID `DocumentsController_content`.
- `DELETE /projects/{projectId}/attachments/{id}` — documents; operation ID `DocumentsController_tombstone`.
- `GET /projects/{projectId}/schedule/gantt` — tasks/scheduling; operation ID `SchedulingController_gantt`.
- `GET /projects/{projectId}/schedule/runs` — tasks/scheduling; operation ID `SchedulingController_runs`.
- `POST /projects/{projectId}/schedule/runs` — tasks/scheduling; operation ID `SchedulePlanningController_calculate`.
- `GET /projects/{projectId}/schedule/runs/{runId}` — tasks/scheduling; operation ID `SchedulingController_run`.
- `GET /projects/{projectId}/schedule/items/{kind}/{id}` — tasks/scheduling; operation ID `SchedulingController_item`.
- `PUT /projects/{projectId}/schedule/items/{kind}/{id}` — tasks/scheduling; operation ID `ScheduleItemsController_override`.
- `GET /projects/{projectId}/schedule/overrides` — tasks/scheduling; operation ID `SchedulingController_overrides`.
- `POST /projects/{projectId}/schedule/dependencies/{kind}` — tasks/scheduling; operation ID `ScheduleItemsController_dependency`.
- `DELETE /projects/{projectId}/schedule/dependencies/{kind}/{id}` — tasks/scheduling; operation ID `ScheduleItemsController_removeDependency`.
- `POST /projects/{projectId}/schedule/overrides/{eventId}/restore` — tasks/scheduling; operation ID `ScheduleItemsController_restore`.
- `PUT /projects/{projectId}/schedule/planning` — tasks/scheduling; operation ID `SchedulePlanningController_planning`.
- `GET /projects/{projectId}/schedule/calendar` — tasks/scheduling; operation ID `SchedulePlanningController_currentCalendar`.
- `PUT /projects/{projectId}/schedule/calendar` — tasks/scheduling; operation ID `SchedulePlanningController_calendar`.
- `POST /projects/{projectId}/schedule/import/preview` — EXCLUDE IMPORT; operation ID `ScheduleImportController_preview`.
- `POST /projects/{projectId}/schedule/import/workbook-preview` — EXCLUDE IMPORT; operation ID `ScheduleImportController_workbook`.
- `POST /projects/{projectId}/schedule/import/workbook-upload` — EXCLUDE IMPORT; operation ID `ScheduleImportController_workbookUpload`.
- `POST /projects/{projectId}/schedule/import/commit` — EXCLUDE IMPORT; operation ID `ScheduleImportController_commit`.
- `POST /projects/{projectId}/change-requests/tasks/{taskId}` — change requests; operation ID `ChangeRequestsController_create`.
- `GET /projects/{projectId}/change-requests` — change requests; operation ID `ChangeRequestsController_list`.
- `GET /projects/{projectId}/change-requests/{requestId}` — change requests; operation ID `ChangeRequestsController_read`.
- `GET /projects/{projectId}/change-requests/{requestId}/impact-map` — change requests; operation ID `ChangeRequestsController_impactMap`.
- `POST /projects/{projectId}/change-requests/{requestId}/commands` — change requests; operation ID `ChangeRequestsController_command`.
- `GET /projects/{projectId}/change-requests/{requestId}/messages` — change requests; operation ID `ChangeRequestsController_messages`.
- `POST /projects/{projectId}/change-requests/{requestId}/messages` — change requests; operation ID `ChangeRequestsController_message`.
- `PATCH /projects/{projectId}/change-requests/{requestId}/messages/{messageId}` — change requests; operation ID `ChangeRequestsController_editMessage`.
- `POST /projects/{projectId}/change-requests/{requestId}/files` — change requests; operation ID `ChangeRequestFilesController_upload`.
- `POST /projects/{projectId}/change-requests/{requestId}/files/multipart` — change requests; operation ID `ChangeRequestFilesController_multipart`.
- `GET /projects/{projectId}/change-requests/files/{attachmentId}/content` — change requests; operation ID `ChangeRequestFilesController_content`.
- `GET /notifications` — support; operation ID `NotificationsController_list`.
- `GET /notifications/summary` — support; operation ID `NotificationsController_summary`.
- `PATCH /notifications/{id}` — support; operation ID `NotificationsController_update`.
- `GET /notifications/events` — support; operation ID `NotificationsController_events`.

Count: 125 source operations; four imports excluded, and dashboard variant excluded from shared view route.
