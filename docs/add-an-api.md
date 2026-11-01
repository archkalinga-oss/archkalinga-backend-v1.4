# Add one API manually

Start with the business action and existing route contract. For a concrete example, follow assigning a task:

1. `src/tasks/controllers/tasks/tasks.controller.ts` exposes `POST /projects/:projectId/tasks/:taskId/assignees`. `assignTask` validates UUID route parameters, receives `AssignTaskDto`, obtains the authenticated actor and calls `TasksService.assignTask`.
2. `src/tasks/dtos/updates/task-mutation.dto.ts` defines `AssignTaskDto`: required membership UUID array(max 100), positive expected revision and 8–200-character retry key. Use class DTOs, nested validation and explicit transformations; optional does not automatically mean nullable. Unknown fields are rejected globally.
3. `src/tasks/services/tasks.service.ts` owns the transaction. Its named methods make the API easy to find. The private update helper locks actor/target identities in sorted order before the project and passes the **same EntityManager** through the action and current-state query.
4. `src/tasks/services/updates/task-updates.ts` applies assignment: live access, saved-result replay before fresh revision rejection, owning reportee/ancestor management, active members, assignment replacement, optimistic revision, audit/delivery and saved outcome. `src/tasks/queries/shared/access.ts` supplies focused current authorization; it does not grant review/reopen authority to broad administrators.
5. Add a behavioral test in `test/tasks.integration.spec.ts` using its isolated container/transaction fixture: valid assignment, outsider, inactive member, stale revision, same-key replay, changed-key-content conflict, failed-write rollback and concurrent decisions where relevant. For HTTP shape/validation, extend `test/task-http-contract.integration.spec.ts` and build first.

For a new action, add an explicit service method and focused action file rather than a universal repository/controller. Pass EntityManager as the first argument to write/query functions. Pure policy functions receive facts and return decisions; they do not call Nest/database code. Checklist execution and available-action explanations both call `evaluateChecklistTransition`; change-request actions and explanations share their XState workflow. Never add writable task completion/progress fields.

Use existing immutable history and saved-result patterns rather than inventing another table or retry system. Record domain writes, audit, saved result and event intent in one transaction. External uploads happen outside SQL and require preallocated-key compensation; external delivery happens after commit.

Update the preserved API contract only for an approved contract change. `npm run api:export` retains the selected source request/response schemas and updates list query schemas from current DTO decorators. It does not prove response behavior; the compiled HTTP schema tests do. `npm run api:check` detects artifact drift. The baseline has intentionally excluded import/dashboard contracts.

Run typecheck, lint, build, relevant isolated tests and formatting. Broaden verification when a shared rule/query/driver adapter changes. Read `progress.md` for the final complete run and `operational-readiness.md` before using real providers.

## Numeric relation and serializer update

Use the current identity/serialization map in entity-dto-service-serializer-map.md. Public UUIDs stay in DTOs; resolve the authorized entity and assign its named relation with the same EntityManager. Numeric pkid identifiers never enter public DTOs/responses. Use explicit `{ id: uuid }` mutation criteria, not the numeric-primary shorthand. Entity relationships use only named relations; do not add scalar FK aliases, VirtualColumns or @RelationId. Select needed relation identities explicitly and map UUID response fields at the boundary. New responses require an explicit feature serializer/policy and actual HTTP privacy tests; run `npm run serializers:check` as well as API checks. The existing SQL migration assets 1–9 are historical; prepared migration 0010 is required only through a separately authorized schema rollout, never automatically applied to existing data.
