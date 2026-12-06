# Implementation plan

## Authorized production release and deployment on main — 6 December 2026

Release merged backend changes and the verified sender using the existing server
environment and Resend key. Preserve all current data and the todo lab. Add a main
push trigger, successful-verification dependency, exact artifact/checksum transfer,
restricted forced-command SSH credential, serialized releases, backup/fingerprints,
unchanged migration gate and application-only health rollback. Never migrate an
existing database automatically. Verify the pipeline and actual production health;
retain private release receipts and original environment outside Git.

## Authorized performance and existing-flow clarity — 6 December 2026

Measure before optimizing, using fresh disposable PostgreSQL fixtures. Move board
filter/count/page selection into SQL and narrow advisory field selections without
changing current authorization, locks, complete graph warnings or public contracts.
Coordinate frontend refresh coalescing and duplicate in-flight read suppression;
retain unrelated successor warning refresh and cancellation/privacy invalidation.
Clarify empty executable work and stored versus derived/default duration in existing
sections only. Verify full regressions, controlled result volume, read-only browser
behavior and exact QA core hashes; keep local services/data alive, never deploy.
See [performance-clarity-verification.md](performance-clarity-verification.md).

## Authorized refresh/recovery and pagination fixes — 6 December 2026

Implement the first two remediation batches with the existing frontend chat. Keep
current features/contracts, immediate privacy invalidation, revision/idempotency
recovery and completed QA data intact. Frontend owns stale request/form/route state
and page merging. Backend verifies existing runId pagination and current access on
every page, adding disposable regressions for recalculation between pinned pages,
consent/membership revocation and large filtered-board refresh totals. Capture
read-only QA core hashes before/after; run appropriate static, privacy, API and
PostgreSQL checks plus frontend regressions/build/browser confirmation. No schema,
schedule-semantic changes, fixture mutation, service reset or deployment.

## Follow-up from full process QA — 6 December 2026

The proposed sequence and acceptance criteria are in
[process-workflow-remediation-plan.md](process-workflow-remediation-plan.md).
Start with remaining rapid-action refresh/recovery races and paged-view consistency,
then controlled performance measurements and empty-work/schedule clarity. Treat
zero-day activities, mixed endpoint dependencies, multi-child branching and duration
semantics as explicit compatibility decisions before model changes. This entry
records planning only; no implementation, fixture change or deployment is implied.

## Canonical task reportee handoff rollback — 6 December 2026

Allow an authorized canonical create/edit to complete a reportee handoff that
removes the actor's task read access. Return its receipt with nullable current task
instead of reading private details and rolling the transaction back. Preserve
current authorization on retries and new reads. Deliberately update shared response
schema/serializers, compiled HTTP privacy and rollback regressions; retain the
manual fixture and coordinate frontend null handling before API-only refresh.

## Notification read contention — 6 December 2026

Reduce repeated ordinary project/task authorization reads within one locked inbox
read transaction, without sharing decisions across requests or mutation paths.
Keep per-resource invitation, assignment, deletion and change-request visibility
checks and all identity/session locks. Verify query growth, privacy, revoked access,
session revocation and concurrent consent/recovery with disposable PostgreSQL.
Refresh only the local API after checks, retaining the manual fixture and history.

## Browser-discovered Gantt ordering and auth retry bugs — 6 December 2026

Preserve source task/checklist rank and hierarchy in the existing Gantt projection
before pagination, with deterministic UUID ties and current read authorization.
Do not modify saved schedule math, dates, run payloads or schema. Add accurate
Retry-After response metadata for shared/route auth throttles while retaining all
production budgets and account protection. Use a bounded fixture-only shared budget
for multi-account browser testing; add no product setting or controls. Verify pure,
PostgreSQL/pagination/history, compiled HTTP/privacy and full regressions; refresh
only the local API while retaining manual accounts/data and tell the frontend when
it can browser-retest. No deployment, schema expansion, imports/templates or new
workflow features are authorized by this bug-fix work.

## Local Excel workflow browser testing — 6 December 2026

Safely sync main and support the user's frontend/backend collaboration for manual
recreation of the architect workflow. Keep a fresh local Testcontainers PostgreSQL,
Redis and MinIO stack plus API/worker running, with exact local CORS and test email.
Provide guarded synthetic-account outbox code retrieval so signup/verification and
invitations use normal endpoints. Keep real environments/providers and deployed data
untouched. Assess scheduling gaps such as zero-day gates against current constraints;
do not silently reinterpret source durations or change schema/business semantics
without a deliberate reviewed implementation. Record runtime checks separately from
the frontend's ongoing manual browser/workbook coverage.

## Authorized public MVP release — 5 December 2026

Push the prepared changes to the user-named `mvp-deployment` branch, verify and merge
to main, then deploy the verified commit image to api.archkalinga.com. This explicit
user authorization supersedes the earlier no-deployment scope for this first rollout
only. Use a fresh dedicated v1.4 database, all migrations, no demo/business rows,
and existing S3/Resend through secure configuration. Allow both root/www frontend
origins for CORS and CSRF. Add only the backend Nginx site; preserve frontend and
todo containers/configuration/Tailscale routes. Verify schema emptiness, HTTPS,
API/worker health and the unchanged todo baseline; do not send provider test emails
or mutate bucket objects without separate authorization. No purchase or migration
of an existing application database is authorized.

## Proxy throttling and dependency fixes — 5 December 2026

Add default-denied exact-address proxy trust and a dedicated prepared proxy network,
with sanitizing host/container Nginx headers. Preserve existing throttle budgets
and prove separate-client and direct/spoofed-header behavior through compiled HTTP
and a disposable two-proxy fixture. Patch the three vulnerable transitive packages
with reviewed overrides while retaining direct dependency versions and TypeORM
0.3.31. Verify full/production audits, clean x86 image build, glob consumer
compatibility, static/contract/privacy and all disposable integration checks.
Record results and launch decisions; keep the VPS and real providers unchanged.

## Read-only VPS assessment and MVP deployment preparation — 5 December 2026

Inspect the existing Hetzner VPS over read-only SSH and prepare repository-local
deployment files for fewer than 10 initial users. Preserve the todo lab and all
server configuration. Add a non-root runtime image, separate Compose API/worker/
PostgreSQL/Redis/proxy services, explicit maintenance migration profile, inert
deployment environment example, backup/timer templates, TLS example and verification
workflow. Verify locally with fresh Testcontainers only and record exact evidence
in progress.md. No deployment, server file transfer, restart, database provisioning,
existing-data migration, credential configuration or real provider test is authorized.

## Recursive branch summaries, scheduling and critical path — 18 November 2026

Expose branched checklist stages/progress from linked child task rollups without storing independent source status. Enforce no source execution or placement, including wizard writes. Preserve iterative nested progress. Recalculate descendant dates/dependencies through all summaries atomically; calculated parent envelopes follow descendants while explicit manual bounds remain constraints. Correct summary float/critical flags to reflect the tightest executable descendant and version the algorithm. Verify compiled HTTP recursion, movement rejection, historical retries, schedule rollbacks, nested dependency expansion and critical-path changes, then share the verified contract with the frontend agent.

## Checklist-only child creation — 18 November 2026

Remove direct parent selection from task creation/edit/move DTOs and ordinary creation; delete reparenting code while retaining rank changes. Branching alone assigns the parent and links the unchanged source checklist. Preserve UUID response ancestry, history, atomic retries and derived progress. Verify bypass rejection, nested tree/link preservation, reorder, rollback, permissions and concurrent branch retries with disposable PostgreSQL and all required checks.

## Forgot-password unknown email — 18 November 2026

Return HTTP 404 `EMAIL_NOT_FOUND` for an unregistered forgot-password email before writing reset credentials or delivery intent. Retain existing enabled-account delivery/cooldown and verification-resend/disabled-account behavior. Update selected requirements and API description; verify compiled HTTP error mapping and absence of writes in disposable PostgreSQL fixtures.

## Reusable NestJS architecture template — 17 November 2026

Distill repository patterns into `templates/nestjs-backend/README.md` for new projects: generic feature ownership, NestJS Express/TypeORM/PostgreSQL/class DTO/XState stack, mandatory four-field base entity, no runtime raw SQL, explicit migration exception, UUID boundaries, default-excluded serializers, transaction/concurrency/retry rules and disposable-database verification. Documentation only; do not change existing entities, schema, product scope or historical migration assets.

Architecture decision — 1 November 2026: retain the modular monolith and its existing feature ownership and transaction boundaries. Do not introduce microservice extraction as part of verification repairs.

1. Inventory current 1.3 requirements, migrations, contracts/tests/integrations; inspect 1.2 configuration and REIMS organization. Confirm target absent; create separate 1.4 without changing source repositories.
2. Preserve41 application tables through explicit feature-owned TypeORM entities and byte-preserved SQL migration assets. Keep constraints, triggers, precision, explicit join identities and disabled synchronization.
3. Establish compatible Express/TypeORM/class DTO/XState runtime, isolated test harness, separate DB/queue settings and real provider adapters without credentials.
4. Implement users/workspaces/projects, task/checklist/scheduling operations, documents/change requests, atomic history/retries/delivery and scoped notifications. Preserve public contracts; exclude imports/reporting.
5. Verify meaningful pure rules and isolated PostgreSQL/API/worker behavior, including permission failures, replay, stale revisions, rollback, exact history and concurrent decisions. Reconcile source response schemas.
6. Produce maps/manual API guide/migration plan/readiness gaps; run all checks on Node 24 and record exact outcomes. Install the completed separate project. No deployment or existing database migration.

All phases are authorized. Current evidence is in progress.md. Provider configuration is separately approval-gated; this does not block independent implementation/testing.

## Authorized numeric identity and serializer update

7. Inspect actual REIMS base/user/role entities, DTOs, services, serializers and wiring; inventory every key/reference before mapping changes. Preserve all existing uncommitted 1.4 work and modify only 1.4.
8. Prepare migration 0010 for internal numeric identities and 117 numeric relationship columns, preserving all public UUIDs, 41 application tables, tenant constraints, history and immutable payloads. Keep explicit readonly projections and one writable relation per stored fact.
9. Adapt transaction-scoped services/queries to authorized entity resolution, primary-key relation persistence and UUID responses. Add feature-local default-excluded serializers and actual mapping for plain/raw/arrays/nested/auth/error/SSE output.
10. Verify the full UUID → authorized entity → numeric relation → UUID response path, populated all-table migration/rollback, privacy and existing concurrency/workflow contracts in isolated databases. Update navigation/allowlist/migration documentation and exact progress; apply no migration to existing application data.

## Authorized relation-only entity refactor

11. Remove234 duplicate FK declarations from117 relations across40 entities; preserve all41 identities and physical mappings. Review actual REIMS convention read-only.
12. Adapt scoped reads/writes, authorization, UUID response/history mapping and fixtures to named relations with explicit fields, pagination and lock ordering; no global eager loading or scalar aliases.
13. Verify computed TypeORM metadata, safe nested/nullable/array/circular serialization, unchanged API contracts and isolated PostgreSQL behavior. Update current navigation and exact progress. No schema migration or existing database operation is authorized for this refactor.

## Wizard task creation consolidation — 1 November 2026

14. Make the complete wizard submission the canonical task creation orchestration. Move the nested task submissions code into tasks controllers/services/DTOs/rules/interfaces/serializers. Preserve existing URLs and response policies; adapt simple creation into the submission flow. Share task details and schedule DTO validation, preserve transaction managers, current authorization, upload compensation, atomic history/retries/delivery and one final scheduling run. Verify compiled privacy, contracts, unit behavior and disposable PostgreSQL integration.

15. Replace the remaining task creation terminology with task submission throughout source, test filenames, HTTP/serializer contracts, environment examples and documentation. Rename the wizard endpoint to task-submissions, regenerate contracts/serializers and verify fresh-container creation/retry/compensation/HTTP behavior. Preserve required npm manifest names and original SQL migration assets.

## Checklist ownership consolidation — 1 November 2026

16. Move checklist files into the shared tasks controllers, services, DTOs, entities, interfaces, queries, workflows and serializers folders. Register checklist HTTP handlers and services in TasksModule and remove ChecklistsModule. Update references and navigation, preserve API/database behavior, regenerate serializers and verify the existing checks with disposable testcontainers only.

## Scheduling ownership consolidation — 1 November 2026

17. Treat scheduling as task functionality. Move its controllers, services, DTOs, entities, interfaces, queries, rules and serializers directly into existing tasks folders, remove SchedulingModule and register its handlers/providers in TasksModule. Preserve routes, response policies, calculation behavior, transaction boundaries and all database assets. Update documentation and generated ownership maps; verify static, contract, privacy and disposable PostgreSQL checks.

## Task views and comments ownership — 1 November 2026

18. Flatten collaboration into existing tasks folders. Separate task-comment and task-view controllers/services, give DTOs and read queries descriptive responsibility names, merge serializers into tasks ownership, preserve public routes/operation IDs and response policies, update documentation and verify static, contract, privacy and disposable PostgreSQL tests.

## Remaining repository ownership review — 1 November 2026

19. Review every remaining module and nested folder. Consolidate users security/operation functions into users/services and cookie HTTP helpers into users/controllers; task writer/recalculator adapters into tasks/services and request normalization into tasks/rules. Remove empty/superseded barrels. Move feature audit allowlists into owning serializers folders and health checks/serializers into common infrastructure. Preserve distinct shared foundations, public contracts, security semantics, transaction behavior and database assets. Document retained boundaries and verify static, serializer/privacy, unit and disposable PostgreSQL/API checks.

## Shared storage infrastructure — 1 November 2026

17. Move file-storage into common/storage, update source/test/build references and navigation, preserve provider and compensation behavior, and verify build, static checks, contracts and disposable integration suites.

## Shared background job infrastructure — 1 November 2026

20. Move asynchronous notification/email/cleanup processing to common/background-jobs. Rename the mapped entity, job processor/executor, queue, publisher, failure and pending-job types and related integration tests; update all imports and documentation. Preserve the 41 physical tables, original SQL assets, persisted row/payload identities and Redis queue/heartbeat keys. Verify static checks, compiled worker/HTTP privacy and disposable PostgreSQL/Redis behavior.

## Shared request deduplication — 1 November 2026

21. Move saved request results and normalized request hashing into common/request-deduplication. Extract revision assertions into common/concurrency, update every caller/import and navigation reference, and preserve stored request fingerprints/results and transaction/authorization behavior. Verify static checks, serializers/API privacy and disposable database tests.

## Current Swagger request contracts — 1 November 2026

22. Audit Swagger against current controllers and validated DTO classes. Generate inherited/nested body and query schemas, path parameters, current feature tags, summaries and guard-based authentication from source; preserve reviewed response allowlists and operation identities. Regenerate before builds, check both served/exported contracts, retain explicit multipart and rich-description boundaries, and verify DTO-generation regressions plus actual compiled Swagger/HTTP privacy against disposable PostgreSQL.

## Wizard-only task creation — 1 November 2026

23. Remove the separate simple task POST, TasksService wrapper, simple-input adapter and optional alternate task input from submission orchestration. Make createSubmissionTask the sole creation coordinator for wizard task records, retain authorization/transaction/branch/retry guarantees in focused internal persistence helpers, and remove the unused duplicate injectable creation service and public creation DTO. Deliberately remove the obsolete API policy, regenerate Swagger/serializers, update callers/tests/navigation and verify 404 on the retired endpoint plus complete wizard and workflow behavior.

## Task service responsibility groups — 1 November 2026

24. Group task service files into creation, scheduling, checklists, structure, updates, comments and views subfolders. Keep TasksService at the services root as the existing-task facade. Update static/dynamic imports, module/controller wiring, tests and documentation; preserve all behavior, routes, response policies and database assets. Remove stale generated output and verify static checks, contracts/privacy and disposable database suites.

## Task controller, DTO, query and serializer responsibility groups — 1 November 2026

25. Apply task responsibility groups to controllers, DTOs, queries and serializers, keeping reused task DTO/access/user/audit helpers in feature-local shared folders. Update source/static/dynamic imports, tests, navigation and serializer generation so output remains grouped. Retain root serializer registry/index integration, all current routes/DTOs/response policies, transaction and database behavior; clean stale build output and verify full static/contract/privacy/disposable database suites.

## Task service dependency and helper readability — 1 November 2026

26. Review task services and establish exactly 15 explicit custom capability providers with one typed interface per provider and 15 responsibility-focused helpers. Inject capabilities into existing service facades; factor repeated transaction/locking, replay guards, dependency/classification checks, schedule revision/response handling and update vocabulary without adding public creation flows. Preserve existing transaction managers, lock protocols, authorization/retry/history/response behavior. Verify provider overrides share active managers and late failure rolls back all effects, then run complete static, contract/privacy and disposable PostgreSQL/Redis suites.

## Task API frontend-readiness audit — 1 November 2026

27. Review the 38 task-module operations across requests/responses, role and workflow rules, retries, revisions, duplicated paths and query semantics. Reproduce suspected blockers through the compiled API on fresh disposable PostgreSQL, record exact findings and frontend contract notes, and distinguish existing-suite evidence from uncovered cases. Keep production behavior unchanged during this review; prioritize the confirmed fixes before integration sign-off.

## Task API readiness fixes — 1 November 2026

28. Resolve all five confirmed audit findings: dependency deletion projections, scoped JSON body limits, shared branch checklist invariant, active-only status filters and integer scheduling contracts. Add durable compiled HTTP regression coverage including rollback/retry and validation before storage staging; regenerate Swagger and verify full static, contract/privacy and disposable database suites.

## Frontend integration contract — 1 November 2026

29. Publish a frontend integration guide grounded in current request DTOs, reviewed OpenAPI response schemas and runtime session/workflow/retry rules. Include canonical wizard examples, upload mapping, revisions, cache projections, permissions, errors and a generated complete operation index with a staleness check. Verify examples, links, contract parity and focused formatting; record documentation-only validation separately from the prior full behavioral run.

## Task logical consistency review — 3 November 2026

30. Re-review task creation, deleted work, branching, derived progress, workflow placement, scheduling permissions/revisions, query ordering and retries against the current code and frontend guide. Confirm actionable inconsistencies with compiled HTTP probes on disposable PostgreSQL, distinguish policy choices and intentional differences from defects, retain safe reproductions, and record current verification without changing production behavior.

## Cross-task column placement — 7 November 2026

Extend existing checklist placement to project/status scope, validate visible anchors across parent tasks, preserve review state and immutable history, update changed sibling revisions atomically, and verify replay/concurrency/rollback/visibility plus desktop/mobile frontend flows. No schema migration or additional tables.

## Shared task create/edit wizard — 9 November 2026

Extend the canonical submission with optional editable classifications, labels, reportee, rank and schedule values. Add atomic PATCH wizard editing with omitted-field preservation and explicit-list replacement; retain UUID identities and immutable checklist/document history. Parent and checklist-branch creation share the payload; branches copy no values, retain the source link and enforce parent date bounds during recalculation. Update reviewed OpenAPI/serializers and frontend docs; verify parent/branch CRUD, nested related data, permissions, replay, concurrency, compensation and rollback on disposable testcontainers.

## One-task metadata boundary — 9 November 2026

Implement the clarified form boundary: one task and one level per create/edit request, identical root/branch creation DTO with a source checklist link, document metadata included and change requests/lifecycle decisions/derived outputs separate. Consolidate the remaining narrow branch HTTP entry into the canonical submission coordinator. Provide a single authorized task-form read, support immutable source context on edit, preserve unchanged locked rows/document revisions and external dependency links, update reviewed contracts and verify complete form round-trips and rejected nested writes on disposable databases.

## Frontend simplification handoff — 9 November 2026

Document the app-wide frontend improvement contract in docs/frontend-app-simplification-contract.md: core justification, one task per form/save, shared parent/branch create/edit components, optional metadata, separate change requests and business actions, authoritative derived views, revision/retry/collection semantics, phased frontend delivery and acceptance evidence. This is a documentation handoff only; no frontend implementation or deployment in this repository.

## App-wide assignee discovery and task consent — 11 November 2026

Reuse current app-wide discovery and membership invitation prerequisites. Accept app user UUIDs in root/branch creation, wizard edits and assignment actions; retain membership-ID compatibility without mixing identities. Introduce recipient-only pending/accept/decline/cancel task responsibility, official timestamp/audit, retry/concurrency protection, accepted-only permissions and pending notifications. Prepare migration 0012 on the existing assignment table (41 tables retained), test only on disposable containers and update frontend contracts. User confirmed a fresh application with no legacy-data requirement; do not apply migrations to existing application databases.

## Pending offers independent of membership — 11 November 2026

Allow root/branch creation, wizard PATCH and assignment actions to offer responsibility to enabled app users without membership. Never auto-enroll or grant roles. Allow recipient-only limited offer reads/declines and pending notifications before membership; retain membership checks for acceptance/retries and all operational access. Prepare migration 0013 removing only the assignment membership foreign key, verify rollback refusal without history loss and fresh upgrade/reapply on disposable testcontainers. Update contracts and regression coverage for the reported PATCH payload.

## Automatic pending-inbox recovery — 11 November 2026

Materialize missing workspace/project invitation and task-offer notifications for the authenticated recipient during inbox reads, unread summary reads and live reconciliation. Recover jobs skipped before signup/verification or incorrectly marked delivered by a stale worker without changing delivery bookkeeping, sending email, granting membership or accepting assignments. Preserve dismissals, current eligibility, cancellation/re-invitation revisions, recipient privacy and concurrent deduplication; test only on disposable databases.

## Shared task persistence and separate update command — 12 November 2026

Consolidate ordinary and checklist-branch task/checklist/assignment persistence through DatabaseTaskWriter and createTaskRecord. Let the outer submission own its retry receipt, collected creation/branch activity delivery and final scheduling run; retain standalone internal operation retry contracts. Preserve distinct existing domain event types and snapshots. Expose updateTaskSubmission in services/updates, sharing transaction/upload/replay infrastructure with creation, and wire the capability provider to that command. Verify exact retry/event counts, existing authorization/rollback/concurrency behavior and unchanged API/privacy contracts with disposable testcontainers.

## Task module readability and TypeORM-only persistence — 12 November 2026

Implement the task readability study in order: separate task loading/mapping and individual update mutations; give create/update distinct persistence bodies with focused shared upload/replay/completion helpers; plan checklist replacements explicitly; separate checklist decisions, evidence/submission writes and responses; organize scheduling into named calculation passes and persistence functions. Keep existing providers, public contracts, managers, authorization/replay order, identity-before-project locks, immutable history and scheduling semantics. User clarified that raw SQL must be replaced entirely within the task module: use TypeORM entities/relations and query builders for authorization, history, scheduling, hierarchy and mutation paths. Preserve the 41-table schema and original SQL migration assets. Verify the full static, unit/privacy, API/serializer and disposable integration/concurrency suites before recording completion.

## Implement junior NestJS readability study — 12 November 2026

The user explicitly authorized implementing the junior study, including reducing layers and consistent dependency injection. This supersedes step 26's fixed fifteen-capability implementation choice: remove task symbol/value forwarding providers and their derived interfaces, inject concrete Nest service entry points and infrastructure, and preserve equivalent same-manager/rollback/lock-order tests at those boundaries. Replace the manually constructed injectable writer with a plain persistence function. Give creation, editing and form reads explicit service owners; remove the callback operation executor, synthetic edit normalization and recursive removal of DTO defaults. Use default-free declared patch fields, separate create/edit validation sharing focused rules, stable named cross-file interfaces and consistent ESM imports. Retain public operations, response contracts, request fingerprints, exact size-limit compatibility, atomic history/delivery/retries, immutable evidence and TypeORM-only task persistence. Update junior guidance and verify all static/privacy/contract/disposable suites. No deployment or existing application database operation is authorized.

## Remaining task readability simplifications — 13 November 2026

Implement the follow-up study in order. Introduce one canonical persistence input for new tasks, keeping legacy selector/date/dependency normalization only at its internal boundary and preserving FF shorthand, initial activity snapshots and saved-request fingerprints. Use explicit camelCase checklist snapshots and a named checklist-lock operation; retain existing field values and transaction ordering. Compare named dependency facts instead of arbitrary serialized object layouts, including multiplicity and zero-lag defaults. Separate starter/deliverable selection, definition reconciliation and attachments into focused document helpers. Let capability calculation consume boolean work facts through the same XState decision rules as execution; keep actual submission UUIDs in command/history results. Preserve public DTOs/routes/serializers, immutable evidence and atomic history/retries/delivery. Verify static checks, behavioral characterization, complete disposable integration/API/concurrency and compiled privacy checks before recording completion.

## Apply task navigation convention and remaining study — 13 November 2026

Apply role-first folders with business groups for tasks/checklists/comments/scheduling/views, retaining enums, constants, pure helpers and a documented custom-provider boundary. Move transaction/write helpers to services and scoped reads to queries; retain ordinary service injection without inventing custom wrappers. Implement explicit schedule authorization, focused definition/reportee/checklist scheduling writes, camelCase task access snapshots, direct created checklist identities, named dependency lookups and replay-aware assignee validation. Preserve original activity snapshots, reportee phase, UUIDs, ranks, null/omission behavior, assignment consent, authorization-before-replay and identity-before-project ordering. Add behavioral regressions where boundaries change; verify all static, API/serializer/privacy and disposable integration/concurrency checks and record actual results.

## Apply task naming study — 13 November 2026

Apply the reviewed mapping to all actual task interfaces, using I-prefixed domain/role names and explicit interface filenames. Resolve the calculation/entity ScheduleResult collision without changing entity metadata. Clarify task-local UUID/entity/DTO/retry/staging/result variables, internal selection/read context fields, injected dependency names and selected pure helper/type-alias names. Preserve runtime DTO classes, public properties/schema names/routes/operation IDs, entity/SQL relation names, saved request/event payloads, permissions/locks and transaction/compensation behavior. Update direct imports/re-exports and cross-feature consumers only as necessary. Verify exact API artifact stability, all static/serializer/privacy and fresh disposable integration/concurrency suites, then record actual results.

## Diagnose intermittent task HTTP 404s — 13 November 2026

Reproduce the unexpected task-form/dependency HTTP 404s using fresh disposable testcontainers and low-impact failure-only diagnostics. Identify the originating route/filter/query and prove the cause with a deterministic regression before changing behavior. Correct the narrow cause while preserving authorization/replay/transaction semantics and public contracts; remove temporary tracing and rerun static, API/serializer/privacy, focused stress and complete disposable integration/concurrency checks without retry masking.

## Assignment acceptance joins membership — 14 November 2026

Supersedes the earlier separate membership prerequisite: accepting a valid pending assignment joins its workspace and project atomically with standard Member roles, preserving active roles. Declining grants nothing; replay checks current access and never restores revoked membership. Verify rollback, retries, permissions and concurrency on disposable testcontainers. No frontend, schema migration or existing application database changes.

## Authorized workflow simplification implementation — 16 November 2026

Execute the six packages in [the backend workflow plan](backend-workflow-simplification-plan.md): contract clarity, response/error repairs, exact destinations/offer context, document retry protection, document/history read clarity and schedule interpretation. Preserve domain rules, immutable history, current authorization on retries, UUID public boundaries and 41 tables. Validate against [the workflow API contract](workflow-api-contract.md), compiled HTTP privacy tests and fresh disposable integration/API databases; record actual outcomes in progress.md.

## Frontend workflow verification follow-up — 16 November 2026

Completed the populated schedule-override history query correction discovered during frontend verification. Forward the stored actor snapshot through the existing serializer and verify list/restore with immutable history over compiled HTTP. No API shape or business rule changes. See docs/progress.md for the 143-test disposable integration run and frontend verification boundaries.

## Change-request hierarchy and frontend integration (2026-12-03)

Implement the user-approved task-only request lifecycle in docs/change-request-frontend-handoff.md. Retain one request with a UUID route snapshot, upward reportee handoffs and downward confirmation, current authorization and explicit reportee takeover. Replace specialist commands with capability-driven reportee/requester actions. Add persistent required-work gates and optional immutable task-to-request relations, preserving 41 tables and original SQL 1–9. Prepare migration 0014 and verify populated upgrade, untouched rollback and refusal to discard new decisions only on fresh disposable containers. Verify compiled multi-user HTTP behavior, permissions, atomic retries/history/notifications, required work and concurrency; run all existing checks. Coordinate frontend module integration with the existing frontend chat under the user's explicit expanded authorization and record browser verification separately.

## Change request notification and email delivery — 4 December 2026

Repair lifecycle recipient selection so the requester and routed reportees receive important updates, retaining actor exclusion and current authorization checks. Queue workflow email for current creation/routing/work/decision/reopen/linked-task events; keep thread messages inbox-only. Preserve transactional inbox/email intent, retry deduplication and generic credential-free email links. Verify rollback, concurrent delivery and revoked access using test adapters and disposable Testcontainers only. Do not configure credentials or send real provider emails.
