# API and acceptance coverage

The backend exposes **125 selected controller operations**. The current endpoint inventory is generated in [the frontend API reference](frontend-api-endpoints.md). Swagger request bodies, query/path parameters, feature groups and authentication are derived from current controllers and validated DTOs, including inheritance and nested wizard inputs. Public workflow additions and deliberate compatibility changes are documented in [the workflow API contract](workflow-api-contract.md). `api-contract-baseline.json` retains reviewed response/manual boundary definitions; `openapi.json` and the served copy are generated and checked by `api:check`. Schema generation does not replace permission, rollback or business-rule tests. See swagger-maintenance.md.

| Selected area             | Implementation / APIs                                                                                                                              | Runtime evidence                                                                                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User management           | `/identity/*`, `/identity/me/*`, `/admin/users`, discovery; workspace/project memberships/roles/invitations/ownership                              | Token consumption/refresh/reset/session/OTP, offboarding, recipient-bound invitation retry, creation defaults, role changes, admin/discovery/ownership race/rollback tests                                                        |
| Task management           | Task/checklist CRUD/assignment/reportee/branch/reopen, task-submissions, operational tree/board/search/comments/dependency graph and schedule APIs | Atomic invalid-reference rollback, concurrent retry/review, self-review/fileless submit, immutable evidence, branch/progress/reopen, complete dependency graph, schedule cycle/calendar rollback and task submission compensation |
| Change requests           | Create/list/detail/impact-map/actions/conversation/file APIs                                                                                       | Reviewer/reportee authority, immutable prior rounds, request approval leaves execution unchanged, concurrent resolution and offboarding lock-order regression                                                                     |
| Documents                 | Definition revisions, uploads/references, exact-version history, content and tombstones                                                            | Outsider/invalid-reference rollback, concurrent revision, frozen definition/file evidence, later revision/tombstone availability, compiled schema checks; storage adapters mocked                                                 |
| Supporting infrastructure | Saved request outcomes, audit, durable delivery, inbox/SSE and health                                                                              | 41-table/schema/rollback and real driver RETURNING regression, delivery retry/parking, compiled worker/Redis test and compiled Express module/validation/session/CORS checks                                                      |

## Requested scenarios

| Scenario                                                                                   | Main test evidence                                                                     | Practical limit                                                      |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1. Verification/login/refresh/reset token reuse and reset session revocation               | users.integration; HTTP session/validation tests                                       | Provider delivery uses test email; real deliverability pending       |
| 2. Workspace/project defaults/memberships and outsider protection                          | memberships.integration; task/document/CR outsider cases                               | Full frontend journeys not run                                       |
| 3. Recipient invitations, duplicate acceptance, role/revocation changes                    | memberships.integration; admin-discovery-ownership.integration                         | Provider invitation emails not sent                                  |
| 4. Atomic task/checklist/assignment/dependency creation and retries                        | tasks.integration; task-submissions.integration; task-submissions-http.integration     | Includes memory storage compensation rather than real bucket objects |
| 5. Assignee submit/current reportee review, stale/concurrent decisions, fileless/dual role | tasks.integration; task-http-contract.integration; checklist pure tests                | Not every custom board status is exercised through HTTP              |
| 6. Reportee-only reopen, immutable acceptance/evidence and ancestor decrease               | tasks.integration; documents.integration; task-http-contract.integration               | No administrative bypass is introduced                               |
| 7. Count underlying child/branch work once                                                 | progress-rollup.spec; tasks.integration branch test                                    | No reporting/dashboard subsystem                                     |
| 8. Dependency/calculation/input atomicity and advisory distinction                         | scheduling.integration; tasks.integration cycle; pure scheduling tests                 | Load/provider/cross-system failure drills pending                    |
| 9. Specialist reviews/reportee resolution, prior rounds, no execution completion           | change-requests.integration; task-http-contract.integration                            | No claim of all file/conversation combinations                       |
| 10. Exact version evidence/current content authority/safe unavailable content              | documents.integration; task-http-contract.integration; task submission reference tests | Actual S3 permissions/missing-object/provider failures unverified    |

The final full-run counts and exact commands are in `progress.md`. Focused source inspection and matching route/schema artifacts are distinct from compiled API and real PostgreSQL test execution. Tests do not establish exhaustive runtime response parity for every endpoint.

## Retained route inventory

- `POST /projects/:projectId/change-requests/:requestId/files` → `change-requests`; `change-requests/controllers/change-request-files.controller.ts` / `upload`.
- `POST /projects/:projectId/change-requests/:requestId/files/multipart` → `change-requests`; `change-requests/controllers/change-request-files.controller.ts` / `multipart`.
- `GET /projects/:projectId/change-requests/files/:attachmentId/content` → `change-requests`; `change-requests/controllers/change-request-files.controller.ts` / `content`.
- `POST /projects/:projectId/change-requests/tasks/:taskId` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `create`.
- `GET /projects/:projectId/change-requests` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `list`.
- `GET /projects/:projectId/change-requests/:requestId` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `get`.
- `GET /projects/:projectId/change-requests/:requestId/impact-map` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `impactMap`.
- `POST /projects/:projectId/change-requests/:requestId/commands` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `action`.
- `GET /projects/:projectId/change-requests/:requestId/messages` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `messages`.
- `POST /projects/:projectId/change-requests/:requestId/messages` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `message`.
- `PATCH /projects/:projectId/change-requests/:requestId/messages/:messageId` → `change-requests`; `change-requests/controllers/change-requests.controller.ts` / `editMessage`.
- `PATCH /projects/:projectId/checklist/:itemId` → `tasks`; `tasks/controllers/checklists/checklists.controller.ts` / `updateChecklistEntry`.
- `POST /projects/:projectId/checklist/:itemId/review-notes` → `tasks`; `tasks/controllers/checklists/checklists.controller.ts` / `saveReviewNote`.
- `GET /projects/:projectId/checklist/:itemId/history/:submissionId/:kind` → `tasks`; `tasks/controllers/checklists/checklists.controller.ts` / `submissionHistory`.
- `POST /projects/:projectId/checklist/:itemId/commands` → `tasks`; `tasks/controllers/checklists/checklists.controller.ts` / `applyChecklistAction`.
- `GET /projects/:projectId/checklist/:itemId/history` → `tasks`; `tasks/controllers/checklists/checklists.controller.ts` / `listChecklistSubmissions`.
- `POST /projects/:projectId/documents/:id/files` → `documents`; `documents/controllers/document-files.controller.ts` / `upload`.
- `GET /projects/:projectId/attachments/:id/content` → `documents`; `documents/controllers/document-files.controller.ts` / `content`.
- `DELETE /projects/:projectId/attachments/:id` → `documents`; `documents/controllers/document-files.controller.ts` / `tombstone`.
- `POST /projects/:projectId/tasks/:taskId/documents` → `documents`; `documents/controllers/documents.controller.ts` / `define`.
- `PATCH /projects/:projectId/documents/:id` → `documents`; `documents/controllers/documents.controller.ts` / `revise`.
- `GET /projects/:projectId/tasks/:taskId/documents` → `documents`; `documents/controllers/documents.controller.ts` / `list`.
- `GET /projects/:projectId/documents/:id` → `documents`; `documents/controllers/documents.controller.ts` / `history`.
- `POST /projects/:projectId/documents/:id/references` → `documents`; `documents/controllers/documents.controller.ts` / `reference`.
- `DELETE /projects/:projectId/documents/:id` → `documents`; `documents/controllers/documents.controller.ts` / `remove`.
- `GET /health/live` → `common`; `common/http/health.controller.ts` / `live`.
- `GET /health/ready` → `common`; `common/http/health.controller.ts` / `ready`.
- `GET /notifications` → `notifications`; `notifications/controllers/notifications.controller.ts` / `list`.
- `GET /notifications/summary` → `notifications`; `notifications/controllers/notifications.controller.ts` / `summary`.
- `PATCH /notifications/:id` → `notifications`; `notifications/controllers/notifications.controller.ts` / `mark`.
- `GET /notifications/events` → `notifications`; `notifications/controllers/notifications.controller.ts` / `events`.
- `GET /projects/:projectId/classifications/:kind` → `projects`; `projects/controllers/configuration.controller.ts` / `list`.
- `POST /projects/:projectId/classifications/:kind` → `projects`; `projects/controllers/configuration.controller.ts` / `create`.
- `PATCH /projects/:projectId/classifications/:kind/:id` → `projects`; `projects/controllers/configuration.controller.ts` / `update`.
- `DELETE /projects/:projectId/classifications/:kind/:id` → `projects`; `projects/controllers/configuration.controller.ts` / `remove`.
- `POST /projects/:projectId/statuses` → `projects`; `projects/controllers/configuration.controller.ts` / `status`.
- `PATCH /projects/:projectId/statuses/:id` → `projects`; `projects/controllers/configuration.controller.ts` / `updateStatus`.
- `DELETE /projects/:projectId/statuses/:id` → `projects`; `projects/controllers/configuration.controller.ts` / `removeStatus`.
- `POST /projects/:id/invitations` → `projects`; `projects/controllers/invitations.controller.ts` / `invite`.
- `POST /projects/invitations/decide` → `projects`; `projects/controllers/invitations.controller.ts` / `decide`.
- `POST /projects/:id/invitations/:inviteId/revoke` → `projects`; `projects/controllers/invitations.controller.ts` / `revoke`.
- `POST /projects/:id/ownership` → `projects`; `projects/controllers/members.controller.ts` / `transfer`.
- `GET /projects/:id/assignment-members` → `projects`; `projects/controllers/members.controller.ts` / `assignmentMembers`.
- `GET /projects/:id/members` → `projects`; `projects/controllers/members.controller.ts` / `list`.
- `PATCH /projects/:id/members/:userId` → `projects`; `projects/controllers/members.controller.ts` / `change`.
- `POST /projects/:id/roles` → `projects`; `projects/controllers/members.controller.ts` / `role`.
- `PATCH /projects/:id/roles/:roleId` → `projects`; `projects/controllers/members.controller.ts` / `update`.
- `DELETE /projects/:id/roles/:roleId` → `projects`; `projects/controllers/members.controller.ts` / `remove`.
- `POST /workspaces/:workspaceId/projects` → `projects`; `projects/controllers/projects.controller.ts` / `create`.
- `GET /workspaces/:workspaceId/projects` → `projects`; `projects/controllers/projects.controller.ts` / `list`.
- `GET /projects/:id` → `projects`; `projects/controllers/projects.controller.ts` / `detail`.
- `PATCH /projects/:id` → `projects`; `projects/controllers/projects.controller.ts` / `update`.
- `PUT /projects/:projectId/schedule/planning` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `planning`.
- `GET /projects/:projectId/schedule/calendar` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `currentCalendar`.
- `PUT /projects/:projectId/schedule/calendar` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `calendar`.
- `POST /projects/:projectId/schedule/runs` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `calculate`.
- `GET /projects/:projectId/schedule/runs/:runId` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `getScheduleRun`.
- `GET /projects/:projectId/schedule/gantt` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `getGantt`.
- `GET /projects/:projectId/schedule/overrides` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `listScheduleOverrides`.
- `POST /projects/:projectId/schedule/overrides/:eventId/restore` → `tasks`; `tasks/controllers/scheduling/schedule-planning.controller.ts` / `restoreScheduleOverride`.
- `PUT /projects/:projectId/schedule/items/:kind/:id` → `tasks`; `tasks/controllers/scheduling/scheduling.controller.ts` / `changeScheduleInputs`.
- `POST /projects/:projectId/schedule/dependencies/:kind` → `tasks`; `tasks/controllers/scheduling/scheduling.controller.ts` / `addDependency`.
- `DELETE /projects/:projectId/schedule/dependencies/:kind/:id` → `tasks`; `tasks/controllers/scheduling/scheduling.controller.ts` / `deleteDependency`.
- `GET /projects/:projectId/schedule/runs` → `tasks`; `tasks/controllers/scheduling/scheduling.controller.ts` / `listScheduleRuns`.
- `GET /projects/:projectId/schedule/items/:kind/:id` → `tasks`; `tasks/controllers/scheduling/scheduling.controller.ts` / `getScheduleResult`.
- `GET /projects/:projectId/views/:kind` → `tasks`; `tasks/controllers/views/task-views.controller.ts` / `getTaskView`.
- `GET /projects/:projectId/search` → `tasks`; `tasks/controllers/views/task-views.controller.ts` / `searchTasks`.
- `GET /projects/:projectId/dependencies` → `tasks`; `tasks/controllers/views/task-views.controller.ts` / `listTaskDependencies`.
- `GET /projects/:projectId/activity` → `tasks`; `tasks/controllers/views/task-views.controller.ts` / `listTaskActivity`.
- `GET /projects/:projectId/tasks/:taskId/comments` → `tasks`; `tasks/controllers/comments/task-comments.controller.ts` / `listTaskComments`.
- `POST /projects/:projectId/tasks/:taskId/comments` → `tasks`; `tasks/controllers/comments/task-comments.controller.ts` / `addTaskComment`.
- `PATCH /projects/:projectId/tasks/:taskId/comments/:id` → `tasks`; `tasks/controllers/comments/task-comments.controller.ts` / `editTaskComment`.
- `POST /projects/:projectId/tasks/:id/move` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `moveTask`.
- `POST /projects/:projectId/tasks/:id/delete` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `deleteEmptyTask`.
- `POST /projects/:projectId/tasks/:id/remove-reportee` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `inheritParentTaskReportee`.
- `POST /projects/:projectId/tasks/:id/classifications` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `classifyTask`.
- `POST /projects/:projectId/tasks/:id/reopen` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `reopenTask`.
- `POST /projects/:projectId/checklist/:id/branch` → `tasks`; `tasks/controllers/structure/task-structure.controller.ts` / `branchChecklistEntry`.
- `GET /projects/:projectId/tasks` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `listTasks`.
- `GET /projects/:projectId/tasks/:taskId` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `getTask`.
- `PATCH /projects/:projectId/tasks/:taskId` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `updateTask`.
- `POST /projects/:projectId/tasks/:taskId/assignees` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `assignTask`.
- `POST /projects/:projectId/tasks/:taskId/reportee` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `changeTaskReportee`.
- `POST /projects/:projectId/tasks/:taskId/checklist` → `tasks`; `tasks/controllers/tasks/tasks.controller.ts` / `addChecklistEntry`.
- `POST /projects/:projectId/task-submissions` → `tasks`; `tasks/controllers/creation/task-creation.controller.ts` / `createTask`.
- `POST /identity/accounts/signup` → `users`; `users/controllers/account.controller.ts` / `signup`.
- `POST /identity/accounts/verify-email` → `users`; `users/controllers/account.controller.ts` / `verifyEmail`.
- `POST /identity/accounts/resend-verification` → `users`; `users/controllers/account.controller.ts` / `resend`.
- `POST /identity/accounts/forgot-password` → `users`; `users/controllers/account.controller.ts` / `forgot`.
- `POST /identity/accounts/reset-password` → `users`; `users/controllers/account.controller.ts` / `reset`.
- `POST /identity/accounts/change-password` → `users`; `users/controllers/account.controller.ts` / `change`.
- `POST /identity/sessions/validate-otp` → `users`; `users/controllers/otp.controller.ts` / `validate`.
- `PATCH /identity/sessions/two-factor` → `users`; `users/controllers/otp.controller.ts` / `configure`.
- `GET /identity/me` → `users`; `users/controllers/profile.controller.ts` / `me`.
- `PATCH /identity/me` → `users`; `users/controllers/profile.controller.ts` / `update`.
- `GET /identity/discovery/:workspaceId` → `users`; `users/controllers/profile.controller.ts` / `discover`.
- `GET /identity/admin/users` → `users`; `users/controllers/profile.controller.ts` / `users`.
- `GET /identity/admin/users/:userId/offboarding` → `users`; `users/controllers/profile.controller.ts` / `offboarding`.
- `PATCH /identity/admin/users/:userId` → `users`; `users/controllers/profile.controller.ts` / `disabled`.
- `POST /identity/sessions/login` → `users`; `users/controllers/session.controller.ts` / `login`.
- `POST /identity/sessions/bootstrap` → `users`; `users/controllers/session.controller.ts` / `bootstrap`.
- `POST /identity/sessions/refresh` → `users`; `users/controllers/session.controller.ts` / `refresh`.
- `POST /identity/sessions/logout` → `users`; `users/controllers/session.controller.ts` / `logout`.
- `POST /identity/sessions/logout-all` → `users`; `users/controllers/session.controller.ts` / `logoutAll`.
- `GET /identity/sessions` → `users`; `users/controllers/session.controller.ts` / `list`.
- `DELETE /identity/sessions/:sessionId` → `users`; `users/controllers/session.controller.ts` / `revoke`.
- `POST /identity/sessions/reauthenticate` → `users`; `users/controllers/session.controller.ts` / `reauthenticate`.
- `POST /workspaces/:id/invitations` → `workspaces`; `workspaces/controllers/invitations.controller.ts` / `invite`.
- `POST /workspaces/invitations/decide` → `workspaces`; `workspaces/controllers/invitations.controller.ts` / `decide`.
- `POST /workspaces/:id/invitations/:inviteId/revoke` → `workspaces`; `workspaces/controllers/invitations.controller.ts` / `revoke`.
- `POST /workspaces/:id/ownership` → `workspaces`; `workspaces/controllers/members.controller.ts` / `transfer`.
- `GET /workspaces/:id/members` → `workspaces`; `workspaces/controllers/members.controller.ts` / `list`.
- `PATCH /workspaces/:id/members/:userId` → `workspaces`; `workspaces/controllers/members.controller.ts` / `change`.
- `POST /workspaces/:id/roles` → `workspaces`; `workspaces/controllers/members.controller.ts` / `role`.
- `PATCH /workspaces/:id/roles/:roleId` → `workspaces`; `workspaces/controllers/members.controller.ts` / `update`.
- `DELETE /workspaces/:id/roles/:roleId` → `workspaces`; `workspaces/controllers/members.controller.ts` / `remove`.
- `POST /workspaces` → `workspaces`; `workspaces/controllers/workspaces.controller.ts` / `create`.
- `GET /workspaces` → `workspaces`; `workspaces/controllers/workspaces.controller.ts` / `list`.
- `GET /workspaces/:id` → `workspaces`; `workspaces/controllers/workspaces.controller.ts` / `detail`.
- `PATCH /workspaces/:id` → `workspaces`; `workspaces/controllers/workspaces.controller.ts` / `update`.

## Workflow simplification coverage — 16 November 2026

The additional GET `/projects/:projectId/assignment-requests/:assignmentId` belongs to tasks and uses recipient-only offer authorization. Existing decision routes return original receipts plus current authorized context. `workflow-simplification.integration.spec.ts` exercises compiled HTTP offer/destination access, keyed document create/upload/pin, concurrent upload retry, late-failure rollback/cleanup, independent histories, 101-row evidence/note continuation, checklist replay/immutable acceptance/reopening, schedule edit context/conflict details, restricted-reader calendar interpretation and hidden-identity suppression. `serializer-http.spec.ts` exercises nested offer and schedule states through actual response allowlists. Existing domain, concurrency, authorization and 41-table suites remain required; actual run results are recorded in progress.md.
