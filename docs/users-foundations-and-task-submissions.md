# Users, memberships and task submission handoff

These features use Nest Express controllers, class-validator/class-transformer DTO classes and the caller's TypeORM EntityManager. Existing `/identity` URLs, public checklistItemId/receipt fields and notification event vocabulary remain compatibility boundaries. There is no import or dashboard implementation in these modules.

## Where behavior belongs

- `users/controllers`, `dtos`, `services`: account verification, password recovery, login, refresh/bootstrap/logout, device sessions, OTP, profiles, discovery and explicit platform-administrator offboarding. `users/guards/session.guard.ts` verifies JWT purpose and live session/user generation and attaches `userId` plus the session actor. `users/services/token-crypto.ts` preserves hashed credentials and encrypted email delivery payloads.
- `workspaces`: creation/default roles/membership, current membership permission checks, role/member management, invitations, archive/restore and ownership transfer. A workspace transfer keeps its retry identity in its immutable audit metadata because saved_request_results is deliberately project-scoped.
- `projects`: project/default stage/calendar creation, role/member management, assignment directory, invitations, archive/restore, ownership transfer, project classifications and custom active statuses. Project ownership uses the saved request result table and its original operation name. Canonical stages and protected owner roles remain protected.
- `tasks`: one atomic task submission with flat checklist entries, scheduling inputs, local checklist dependencies, existing task predecessors, named starter/deliverable definitions, uploaded or pinned source file versions and optional branching. `services/creation/task-creation.service.ts` orchestrates preflight, staging, the final transaction and compensation; `create-task-records.ts` coordinates task/branch persistence and `task-submission-records.ts` owns checklist scheduling/dependency writes; `task-submission-documents.ts` owns exact source-reference validation and document creation. The task submission performs one successful immutable schedule calculation after all inputs are written.

## Contracts retained and pagination additions

Workspace/project list rows retain `{workspace}`/`{project}` wrappers. Detail returns membership and role definitions; project detail also returns permission strings and statuses. Session rows retain the `current` boolean. Security responses retain `accepted`, `verified`, `changed`, `revoked`, `reauthenticated` and `updated` spellings. Project-membership IDs remain distinct from user IDs; the assignment directory returns membershipId/displayName.

Added validated offset/limit filters retain established default result sizes: workspaces/projects 100, memberships/assignment directory 200, classifications 500, admin users 50, session list 100, discovery 30 and offboarding 200. Maximums are explicit in DTOs. Workspace/project lists and member lists accept search/name-or-createdAt sort/direction; classifications retain rank/ID ordering. Internal computation bounds are unrelated to these page sizes.

Task submission HTTP accepts JSON or multipart with exactly one `payload` JSON field and binary parts keyed by starter document fileKey. It rejects unknown nested properties, derived task state, reportee overrides, unrelated parts, duplicate file keys/local identifiers, invalid references and local dependency cycles. Task submission limits are configured with the existing TASK_SUBMISSION_MAX_* environment variables, bounded by the inherited 100 checklist/25 file/10 MiB file/2 MiB JSON ceilings.

## Transaction and security details

Verification/reset token consumption and password-reset session revocation share a transaction. Login failure counters and refresh-reuse revocation intentionally commit before an error is thrown back to the caller. Throwing those errors inside the transaction would erase the protection. Token purposes, issuer/audience, session generation and current revocation are checked independently.

Refresh uses the inherited exact-Origin and timing-safe CSRF comparison, strict HttpOnly cookies scoped to `/identity/sessions`, production Secure cookies and private/no-store responses. Bootstrap reads current credentials without rotating or revoking them. Per-instance IP throttling supplements durable account lockout; only one API instance is supported by that in-memory throttle.

Invitation decisions lock recipient identity and invitation, verify both email and intended account, and reuse the previous desired decision without recreating a grant. Membership role changes and offboarding checks affect later access. Protected owners require explicit recent-authentication ownership transfer. Role/member/classification changes retain before/after audit history and durable delivery in the same transaction.

Task submission retry lookup occurs after current authorization and before stale branch revisions. Both preflight and final transaction revalidate exact source attachment ownership and current permissions. New upload keys are registered before provider calls, so ambiguous put failures are compensated. Compensation checks both document and change-request live file references under a storage lock and queues durable cleanup on failure; existing referenced source keys never enter the compensation list.

## Verification performed by this implementation agent

- Whole-project TypeScript no-emit check passed after the task submission helper split and audit-history parity fixes.
- Scoped Oxlint over users/workspaces/projects/task submission code and the new tests passed without warnings after final audit-history additions. The final whole-project verification log is authoritative.
- `test/users-dtos.spec.ts`: 3 tests passed (nested whitelist, email/display normalization, blank values, optional/null distinctions, string booleans, permission whitelist/duplicates and page limits).
- `test/task-submissions-dtos.spec.ts`: 2 tests passed (required nested task/defaults, derived/unknown field rejection, mode-specific references, local graph/file checks).
- `test/users.integration.spec.ts`: 6 tests passed on disposable PostgreSQL (concurrent one-time verification/reset, reset revokes devices, simultaneous refresh/reuse commits revocation, durable login lockout and concurrent OTP challenge consumption).
- `test/memberships.integration.spec.ts`: 5 tests passed on disposable PostgreSQL (creation defaults/outsiders, intended recipient/concurrent retry/revocation, live role changes, classification/status authority/canonical protection, ownership retry and late-outbox rollback). An earlier run exposed a joined-sort selection error; selecting the joined display name fixed it, and the focused rerun passed.
- `test/task-submissions.integration.spec.ts`: 4 tests passed on disposable PostgreSQL with memory storage (concurrent retry/one run, local graph rejection before upload, ambiguous upload compensation, late delivery rollback, pinned exact file identity and branch retry).
- `test/task-submissions-http.integration.spec.ts`: 1 compiled Nest Express HTTP test passed for JSON and multipart success, nested writable derived-state rejection and mismatched file parts; S3 methods were mocked to memory.
- A production TypeScript build passed before the compiled task submission HTTP test. Task submission helpers were then separated by responsibility; the final focused rerun passed all 15 users/membership/task submission PostgreSQL tests. The final whole-project build should include that refactor.

All database verification above used newly created PostgreSQL testcontainers named `archkalinga_v14_test`. No existing application database was read or migrated. No email was sent and no bucket object was uploaded/deleted. Test security credentials were isolated fixture values.

## Verification limits and customization

The named suites exercise meaningful negative/concurrent/rollback cases but do not prove every inherited endpoint response at runtime. API-wide operation-ID/schema/response parity requires the final filtered contract check. Admin/discovery and project ownership have source-backed implementations but did not each receive dedicated real-PostgreSQL acceptance cases in this agent's focused suites. Actual provider email and private storage credentials, network behavior, operational telemetry and deployment readiness remain separate checks.

Change permission behavior in the focused live-access functions and DTO permission whitelist, retaining owner/reportee distinctions. Change token lifetimes in token signing and the explicit session expiry writes together. Change task submission bounds in task-submission-limits plus DTO hard ceilings deliberately. Add an API through a validated controller method, a subject-specific DTO, a named service transaction receiving the manager, focused rules/queries, atomic audit/delivery/retry writes and a behavioral test that includes authority and rollback.

## Additional administrator/discovery/ownership verification

A later focused `test/admin-discovery-ownership.integration.spec.ts` run passed nine isolated PostgreSQL cases: administrator allowlist/current recent session/self-disable protection, privacy-safe offboarding preflight, reportee/ownership blockers, discovery opt-in/current membership/privacy/literal wildcard search, competing project ownership handovers with replay before stale revision checks, stale/inactive successor/archived-project handling, late-delivery rollback, disabling racing successor ownership acquisition, and disabling/session revocation rollback. These close the earlier administrator/discovery/project-ownership focused-test limitation.

Review also found that the inherited shared user-list DTO advertised search while administrator/session list services ignored it. The services now honor account name/email and own-device-name search before pagination, with literal `%`/`_` handling; regression cases were added. Their execution is pending the coordinated dependency update/full verification pass. The nine-case run above preceded that search change.

Final dependency-update verification used Node 24.22.0 and Vitest 5.0.5. Typecheck and scoped lint passed; five DTO/rule tests passed. The focused PostgreSQL run passed users 7, memberships 5 and task submissions 4. Administrator/discovery/project-ownership passed all 10 cases on its final rerun, including administrator name/email search. Its first combined run matched a legitimate earlier literal-search fixture ahead of the new account because pagination precedes the assertion; using a unique literal prefix corrected the fixture. The session-device search regression passed. Thus all 26 focused PostgreSQL cases passed across the combined run and focused rerun. No production bug was found in the reviewed authorization/concurrency paths; no extra production fix was needed beyond honoring the advertised user-list search filters.

## Six-digit account verification codes

Email verification, password reset and login OTP use six-digit strings. Account verification/reset codes expire after 10 minutes and are consumed once under a row lock. Five incorrect account-code attempts invalidate both pending account codes and apply the existing 15-minute account lockout; this shares the durable login failure counter. Request throttling and the 60-second resend cooldown remain. Requesting another code does not reset the attempt counter.

`POST /identity/accounts/verify-email` requires `{ "email": "person@example.com", "token": "123456" }`. `POST /identity/accounts/reset-password` additionally requires `password`. The existing `token` field now holds exactly six digits; JSON numbers are rejected. The email scopes lookup so collisions between different accounts cannot select another account. Clients must send the email with both requests. Existing long account codes must be replaced by requesting a new code. Session/JWT/CSRF and invitation credentials retain their existing formats.

## Canonical task creation

Only `POST /projects/:projectId/task-submissions` accepts task creation. `createSubmissionTask` coordinates the task or branch record from the complete wizard input; `writeSubmissionTask` is its transaction-scoped record helper. `TasksService` owns existing-task reads and mutations. There is no simple-task adapter, alternate task-input override, public simple creation DTO or duplicate injectable creation service. Use the nested task/checklist/dependency/document fields directly.
