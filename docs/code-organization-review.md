# Organization review

The current task layout is documented in [Task services and helpers](task-providers-and-helpers.md#navigate-by-responsibility). Earlier dated sections below describe the implementation at the time of each review.

Public controllers and services use business actions such as createTask, assignTask, changeTaskReportee, submit/review/reopen and approve/resolve a change request. Framework wiring, DTO validation, pure policies, query functions, transaction actions and provider adapters have distinct locations. Interfaces are one named interface per interfaces/ file; entities are one explicit table per file. Entity relationships are named relations only; UUID identifiers stay at public boundaries and relations are loaded deliberately.

The larger handlers were reviewed by responsibility rather than split at arbitrary line counts. Checklist/task creation, task submission and change-request actions retain linear transaction orchestration so authorization, historical replay, expected revisions, domain writes, audit, saved result and delivery intent can be read together. Their policy/calculation/reference/storage helpers are separate. No hidden global repository or second database transaction is used inside a business operation.

Pure CPM/calendar/graph functions are inherited selected algorithms with dedicated fixtures, including graph limits and deep hierarchies. Their length reflects algorithm steps, not an added product framework. Three production service files exceed the preferred 250-line target but stay below the 350-line review threshold; their named responsibilities are task creation/options, session security and scheduling inputs. Further extraction should follow a concrete responsibility boundary, not create generic facades.

TasksService exposes explicit action methods. Its private task-update transaction wrapper shares only identity/project locking and response assembly; the focused task-updates file keeps the four small supported mutation cases and existing retry operation names together. The manual guide identifies the assignment branch directly.

The identity/serializer update adds explicit one-table entities with an inherited numeric/public identity base, feature-owned serializer files, and named entity-resolution/query helpers. Migration 0010's ordered SQL and separate key inventory are reviewed schema infrastructure. Serializer generation reads the selected response contract rather than entity fields; it does not create domain behavior or replace transaction-scoped use cases. The current identity/serialization map documents relation-only entity properties, deliberate boundary UUID projections and the numeric-primary mutation shortcut distinction.

Checklist controllers, services, DTOs, entities, interfaces, queries, workflows and serializers share the corresponding folders under `src/tasks`. `TasksModule` owns checklist registration; there is no separate checklist module or directory.

Scheduling is functionality owned by tasks. Its controllers, services, DTOs, entities, interfaces, rules, queries and serializers live directly in the corresponding `src/tasks/` folders. TasksModule registers scheduling handlers and providers; there is no separate SchedulingModule or scheduling subfolder.

Task views and comments use the shared tasks folders. TaskCommentsController/TaskCommentsService own comment operations; TaskViewsController/TaskViewsService own tree/board views, search, dependency reads and activity. Separate query files name each read responsibility. No collaboration folder remains. Established CollaborationController_* operation IDs are retained solely for public contract compatibility.

## Remaining repository review — 1 November 2026

Reviewed all source modules and nested folders. Features use shared controllers, services, DTOs, entities, queries, rules, workflows, interfaces, constants and serializers folders rather than nested functionality modules.

| Area reviewed                                       | Result and responsibility                                                                                                                                                                                                                            |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users security and operations                       | Password hashing, token cryptography, account-code verification and security-email intent now live in users/services. Each file retains its separate responsibility; no security or operations folder remains.                                       |
| User session cookies                                | HTTP cookie/CSRF handling lives in users/controllers/session-cookies.ts, alongside its controller callers.                                                                                                                                           |
| Task operations and helpers                         | Database task writer and schedule recalculator adapters live in tasks/services; pure request normalization lives in tasks/rules/build-task-request.ts. Removed superseded and empty barrels and both folders.                                        |
| Feature audit facts                                 | Each feature owns serializers/audit-fields.ts. Activity retains the aggregate allowlist and shared snapshot/storage logic, importing only constant maps from features.                                                                               |
| Health                                              | Common HTTP infrastructure owns health.controller.ts; common serializers own its allowlist. Public routes and operation IDs remain unchanged.                                                                                                        |
| Workspaces and projects                             | Retained supporting modules: they own distinct tenant/membership/role/invitation boundaries and project configuration. They are shared foundations, not additional product areas.                                                                    |
| Notifications                                       | Retained its module for scoped inbox reads, notification visibility and guarded live events across product areas.                                                                                                                                    |
| Activity, request deduplication and background jobs | Retained shared audit persistence, transactional saved request results and durable worker delivery across product areas. Feature-specific facts live with their owner.                                                                               |
| Database, configuration and file storage            | Retained shared persistence/migrations, validated environment configuration, storage and compensation adapters. Each supports multiple product areas and API/worker entry points.                                                                    |
| Common and remaining technical folders              | Retained framework HTTP DTOs/filters/contracts, response mapping/interfaces, base entities/errors, guards/decorators, pure rules and transaction workflows. These separate real technical responsibilities without creating nested business modules. |

The four product areas remain users, tasks (including checklists/scheduling/views/comments), change requests and documents. No API, entity/table, authorization, token/cookie algorithm, transaction or provider behavior changes are intended by this consolidation. Original SQL assets and migration metadata remain separate and unchanged.

## Task readability and ORM boundaries — 12 November 2026

This task-specific map supersedes the earlier task handler descriptions above. Responsibility folders remain under the existing TasksModule; no additional feature module, provider framework or schema was added.

| Developer question                           | Entry point and focused implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where is the task detail response assembled? | [readTask](../src/tasks/queries/tasks/read-tasks.ts) delegates to [loadTaskDetails](../src/tasks/queries/tasks/load-task-details.ts) and the pure [buildTaskDetailsResponse](../src/tasks/queries/tasks/build-task-details-response.ts). Visibility is in [visibleTasks](../src/tasks/queries/tasks/visible-tasks.ts).                                                                                                                                                                                            |
| Where does a small task mutation happen?     | [applyTaskUpdate](../src/tasks/services/tasks/task-updates.ts) retains authorization/replay/revision/completion order and dispatches to [named record operations](../src/tasks/services/tasks/task-update-records.ts).                                                                                                                                                                                                                                                                                            |
| How do creation and editing differ?          | [TaskCreationService](../src/tasks/services/tasks/task-creation.service.ts) and [TaskUpdateService](../src/tasks/services/tasks/task-update.service.ts) show their own complete workflows. [Submission transactions](../src/tasks/services/shared/submission-transactions.ts) share only authorization/locking/replay checks; upload and completion helpers contain no operation callbacks.                                                                                                                       |
| What owns creation history and scheduling?   | Transaction-level [ordinary creation](../src/tasks/services/tasks/ordinary-task-records.ts) and [branch creation](../src/tasks/services/tasks/checklist-branch-records.ts) return activity intent. [Submission completion](../src/tasks/services/shared/complete-task-submission.ts) records the existing events, saves the outer receipt and performs final scheduling in the same transaction. Standalone internal wrappers retain their established retry contracts.                                           |
| How does checklist replacement work?         | [planChecklistChanges](../src/tasks/rules/checklists/plan-checklist-changes.ts) determines removals and whether existing ranks remain. [editWizardChecklists](../src/tasks/services/tasks/edit-wizard-checklists.ts) applies the plan through [focused record helpers](../src/tasks/services/tasks/wizard-checklist-records.ts); omitted fields, explicit replacement and historical work keep their existing semantics.                                                                                          |
| Where are execution/review decisions made?   | [applyChecklistAction](../src/tasks/services/checklists/apply-checklist-action.ts) coordinates the operation. [decideChecklistAction](../src/tasks/rules/checklists/decide-checklist-action.ts) handles the pure decision, [checklist-action-records](../src/tasks/services/checklists/checklist-action-records.ts) handles submissions/evidence and checklist writes, and [checklist-action-response](../src/tasks/services/checklists/checklist-action-response.ts) handles atomic completion/replay responses. |
| Where is the scheduling algorithm?           | [calculateSchedule](../src/tasks/rules/scheduling/calculate-schedule.ts) names the lower-bound, natural-finish, forward, upper-bound, backward and output phases. [recalculateProject](../src/tasks/services/scheduling/recalculate-project.ts) coordinates database input, calculation and [immutable result persistence](../src/tasks/services/scheduling/save-schedule-results.ts).                                                                                                                            |

Task production code uses TypeORM entities, named relations and query builders. It contains no raw SQL statements, direct `.query()` calls or `queryRows` calls. Public UUID projections are explicit plain boundary objects; entity persistence uses authorized related identities in the active manager. Query-builder predicates and expressions implement locks, revisions, transaction timestamps and JSON values without embedding standalone SQL queries. Shared database locking, audit and retry infrastructure remains outside this feature and is not reimplemented here. The architecture regression in [task-orm-boundary.spec.ts](../test/task-orm-boundary.spec.ts) checks this boundary.

When adding a task operation, keep its coordinator focused on the business sequence. Extract helpers for a complete job such as loading a context, deciding a transition, saving a definition or assembling a response. Pass the active EntityManager to every database helper. Keep authorization before replay, preserve operation-specific request fingerprints and omitted/null/empty-list semantics, and retain atomic domain/history/receipt/delivery writes. Keep mathematical passes and visibility rules explicit rather than hiding them behind generic callbacks. Add behavioral tests where a changed boundary could alter permissions, revisions, retries, history or rollback.

## Junior NestJS developer readability study — 12 November 2026

### Scope and conclusion

Source-level walkthrough of the current task module after the preceding readability/ORM refactor. This is an engineering assessment from a junior developer's perspective, not an observed onboarding/usability test. Production code and runtime behavior were not changed for this study; runtime suites were not rerun.

The module has 327 TypeScript files: 53 service files, 40 query files, 58 interface files, 16 provider files (15 capability bindings plus their aggregator), 65 serializers, and the remaining controllers, DTOs, entities, helpers, rules and workflows. These counts identify navigation cost, not defects. One entity/interface per file and reviewed serializer boundaries are established repository requirements. Reducing these counts indiscriminately would conflict with useful constraints.

The recent refactor improved local functions, particularly task reads, explicit checklist decisions and scheduling phases. It did not fully simplify the path through the module. The next priority is fewer concepts and navigation steps per ordinary change, not shorter functions or more helpers.

### What a junior should learn, and what the application should explain

| Category                           | Concepts                                                                                                                                                                                                                       | Treatment                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NestJS foundation                  | Modules register controllers/providers; controllers handle HTTP inputs; injectable services implement use cases; guards identify/authenticate callers; DTO classes validate data; interceptors handle cross-cutting HTTP work. | Use a consistent controller → service → focused database/rule helper path as the default example. Explain exceptional endpoints separately.                                  |
| TypeScript/TypeORM foundation      | Async functions, explicit parameters/results, named entity relations, project-scoped queries, query builders, and a transaction's EntityManager.                                                                               | Keep these visible in ordinary examples. Explain why pkid is selected for persistence while UUID id is used publicly. Avoid unrelated advanced types in the first example.   |
| Necessary application rules        | Reportee versus assignee authority; pending assignment consent; inherited management; task/checklist branching; derived progress; immutable accepted evidence.                                                                 | Provide a short glossary and concrete examples. These rules cannot be removed just to make the code look simpler.                                                            |
| Necessary reliability/security     | Authorization before replay, expected revisions, idempotency keys, identity-before-project locks, atomic history/receipt/delivery, upload compensation and a final authorization check after staging.                          | Teach this as the application's operation lifecycle, not as basic NestJS behavior. Centralize the implementation where appropriate without concealing transaction ownership. |
| Specialist knowledge               | CPM scheduling, forward/backward timing passes, calendars and dependency-boundary rules.                                                                                                                                       | Keep isolated and documented. A junior changing a task title should not need to understand the scheduling algorithm.                                                         |
| Optional implementation complexity | Multiple pass-through provider wrappers, callback operation descriptors, inferred cross-file types, mixed DI/manual construction, synthetic edit data and inconsistent internal names.                                         | Simplify or standardize these deliberately. They are design choices, not prerequisites for learning NestJS.                                                                  |

### Walkthrough findings

1. **Creation is still expensive to trace. High priority.** The path passes through TaskCreationController, TaskSubmissionService, a TASK_SUBMISSIONS capability binding, createTaskSubmission, executeTaskSubmission, persistTaskSubmission, an operation.save callback, saveCreatedTaskSubmission, createSubmissionTask, an ordinary/branch adapter, transaction-level creation, DatabaseTaskWriter and createTaskRecord. Providers/interfaces add navigation even where they add no runtime call. A junior must understand both the business action and the operation-descriptor mechanism before finding the actual write. Prefer a conventional injectable service with an explicit create method and private/feature-local transaction steps. Keep genuinely reusable persistence and pure rules; reconsider wrappers that only forward the same arguments. Do not remove a step solely because it is short.

2. **The custom provider layer needs a clearer justification and entry point. High priority.** TaskSubmissionsOperations derives methods with typeof implementation functions; a symbol and useValue binding connect those functions back to a facade service. Meanwhile TaskAssignmentConsentService contains its operation directly. Custom providers are legitimate NestJS, but applying this extra pattern everywhere is not necessary for a junior's first task operation. Choose a consistent primary service style. If capability bindings are retained, document which dependency is replaceable and why. Earlier implementation-plan step 26 deliberately established exactly 15 capabilities, and provider tests verify manager propagation and rollback. Any consolidation must explicitly revisit that decision and retain equivalent tests; it is not an automatic cleanup.

3. **Dependency injection and manual construction disagree. High priority.** DatabaseTaskWriter is decorated Injectable and implements ITaskWrite, yet ordinary-task-records and checklist-branch-records instantiate it with new DatabaseTaskWriter(). That decorator/interface does not make these manually created instances injectable. A junior could add a constructor dependency and reasonably expect Nest to provide it. Either inject a registered writer through the owning service, or make persistence a clearly non-injectable function/helper. Do not present both patterns for the same component.

4. **The operation descriptor is a second control-flow language. High priority.** TaskSubmissionOperation carries scope/event configuration and request/save callbacks. executeTaskSubmission executes callbacks whose implementation is elsewhere. It successfully shares safety behavior, but a reader must mentally substitute the callbacks to see what create/update does. Prefer explicit create/update service methods with named upload, preflight, transaction and completion helpers. Share a small amount of lifecycle code where it remains obvious. Standard database.transaction(manager => ...) callbacks are a necessary transaction boundary; a callback registry layered over them is optional. Preserve separate preflight/final checks and compensation on failure or a losing replay.

5. **Edit validation requires understanding synthetic data. High priority.** normalizeTaskSubmissionEdit supplies a fake 'Edit task' title and constructs checklist titles from dependency references to reuse create validation. taskSubmissionPayload recursively removes DTO-initialized fields after validation so omitted fields remain omitted. A junior must distinguish original patch, synthetic validation input and persisted state. Prefer explicit create/update validation entry points sharing small rule functions. Patch DTOs should avoid defaults that imply requested changes; preserve undefined/null/empty-list distinctions. Keep class-validator/class-transformer DTO classes. Simplifying validation must preserve existing error/retry behavior and prove omission handling with tests.

6. **Names and ownership make related code look unrelated. Medium priority.** TaskEditWizardController lives under controllers/creation and uses a service under services/creation. updateTaskSubmission calls editTaskSubmission, while createSubmissionTask/writeSubmissionTask/createTaskRecord describe different levels of creation. TasksService has a private applyTaskUpdate that calls another applyTaskUpdate. Choose one internal vocabulary: HTTP action, use-case orchestration, transaction write and pure rule. Put edit ownership with updates where practical, and distinguish facade methods from transaction functions by responsibility. Preserve public URLs, operation IDs, DTO contracts and historic event/request names unless a separate contract change is authorized.

7. **The module contains several meanings of 'submission'. Medium priority.** TaskSubmissionDto is a create/edit form payload; ChecklistSubmission is an execution attempt submitted for review. Reportee, owning reportee, manager, project member and accepted assignee are also distinct concepts. Add a glossary before asking a junior to read the full workflow. Include examples: accepting an assignment grants execution authority only after the other access prerequisites; an administrator's broad visibility does not make that person the owning reviewer. Prefer precise internal helper names over more generic 'submission' helpers.

8. **Shared types should describe data directly. Medium priority.** TaskDetailsData uses Awaited<ReturnType<typeof requireTaskAccess>> and derives advisories from another function. persistOrdinaryTask similarly derives its context from prepareTaskCreation. These types stay synchronized, but understanding a field requires following another implementation. Prefer named data interfaces such as TaskAccess and TaskCreationContext for stable cross-file boundaries. Keep inference and utility types where local and useful. Avoid spreading another near-identical command/context interface across every forwarding layer; one interface per file remains the repository rule.

9. **A uniform call signature can add noise. Medium priority.** updateTaskDetails receives projectId and userId although its write uses manager, taskId and input. Repeated groups of four UUID strings and broad input objects obscure which values each helper actually needs. Pass only needed arguments. Use a small named command when several identities genuinely travel together, and resolve authorized relations before persistence. Do not introduce an application-wide context object that hides dependencies. Explain helper preconditions, especially when authorization occurs in the caller.

10. **Returning activity intent is clearer, but side effects still need an ownership rule. Medium priority.** prepareTaskCreation performs authorization and assignee resolution; persistOrdinaryTask also checks permissions and rules; createOrdinarySubmissionTask records a schedule-override event, while completion flushes the returned creation activity. These are valid behaviors, but names alone do not fully reveal them. Document which layer owns authorization, changes, activity, recalculation and retry results. Use action names that disclose significant effects. Do not move event timing or remove distinct domain events merely to make all helpers look alike.

11. **Some navigation overhead comes from compatibility and tooling. Lower priority.** withLockedProject is now an alias for withTaskActorTransaction; imports mix .ts and .js; several generated serializer comments retain historical controller names. Use a canonical internal helper/import convention and label compatibility names clearly. Serializer files must remain explicit public allowlists. A junior needs the actual registry/source-contract path and regeneration commands, not instructions to edit 65 generated outputs manually. Correct generator metadata deliberately if historic labels confuse maintainers; do not hand-edit generated security boundaries.

12. **Tests should support an ordinary first change. Medium priority.** Existing permission, concurrent retry, rollback and provider-override tests are valuable. Large database fixtures and multi-purpose scenario files make the first small test harder to find. Document one small example for a pure rule, one manager-scoped persistence change and one HTTP request. Reuse named fixtures for users/project/task setup while keeping caller identity, revision, expected history and rollback assertions visible. Simplify test setup without replacing behavioral tests with mocks of the implementation.

### Changes a junior should be able to make

| Change exercise                         | Files/concepts the developer should need                                                                              | Knowledge that should stay outside that exercise                               |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Adjust a title validation rule          | The relevant create/update DTOs and their validation tests; an integration/HTTP regression if accepted input changes. | Provider symbols, scheduling passes and immutable evidence internals.          |
| Change how an existing title is saved   | Explicit update use case, its detail writer and revision/retry tests.                                                 | Generic operation callbacks and unrelated assignment/reportee mutation bodies. |
| Expose an already authorized task field | Data loader when needed, response mapper, reviewed response contract/serializer source and privacy test.              | Entity-wide automatic serialization or scheduling internals.                   |
| Change a checklist execution rule       | Pure transition rules and behavioral fixtures, then its coordinator if persistence effects differ.                    | Multipart form parsing and create-validation normalization.                    |
| Fix a schedule calculation rule         | Named scheduling pass and domain fixtures, followed by disposable integration checks.                                 | HTTP/provider wiring unless an API contract actually changes.                  |

These are targets, not claims that every current exercise is already this small. Avoid new abstractions merely to meet a file/line-count target. A useful helper owns a recognizable job, has clear inputs/results, and can be understood without reconstructing a hidden calling convention. Keep tightly coupled, single-use steps together when extraction adds more navigation than clarity.

### Recommended next sequence and acceptance

First document a canonical read and a canonical mutation, the domain glossary, and the operation lifecycle. Then choose the service/DI convention and resolve the manually constructed injectable writer. Next simplify create/update control flow and edit validation. Finally align names/folders/types and improve the small-change test recipes. Keep the existing pure scheduling/transition rules, TypeORM-only task persistence and serializer protection boundaries.

Review success by walking through concrete changes, not by counting shorter functions. For each exercise above, the developer should be able to identify the HTTP entry point, actual mutation/mapper, relevant business rule, transaction owner and test without inspecting unrelated features. A code walkthrough with a real junior would provide better evidence than this static assessment. Any later implementation must retain current contracts, same-manager writes, authorization before replay, lock ordering, omission semantics, revision checks, atomic history/delivery and immutable accepted work, followed by the required static/privacy/contract/disposable concurrency suites.

## Junior study implementation — 12 November 2026

The user authorized replacing the earlier fixed capability arrangement. TasksModule now registers concrete services with ordinary constructor injection. All fifteen task symbol/value capability wrappers and their derived interfaces are removed. Stateless helpers are plain functions; the former injectable writer is now saveTaskRecords, with a named TaskWriteCommand. There is no manually constructed injectable task service/writer, callback operation descriptor or facade around creation/editing.

Creation now starts at TaskCreationService.createTask, editing at TaskUpdateService.editTask, and form reads at TaskFormService.getTaskForm. Create and update each display their preflight, staging, final locked transaction, completion and compensation sequence. They share focused helpers and a data-only context. Create persistence has one entry point for the branch choice and related records. Edit persistence consumes only the original patch and uploads; it receives no second synthetic creation object.

Edit DTO classes declare optional fields without creation initializers. Explicit readTaskCreationPayload/readTaskEditPayload entry points replace a boolean-selected parser and recursive omission cleanup. Shared file/source/dependency rules operate on the appropriate actual input. An isolated byte-count helper retains the former serialized size boundary without feeding compatibility values into validation or persistence. Stable TaskAccess, ProjectAccess, TaskCreationContext and ChecklistBranchContext interfaces make cross-file data explicit; ESM source imports consistently use .js. Helpers take only the values they need, and the service's runTaskUpdate name distinguishes its transaction boundary from applyTaskUpdate.

The former token-override tests were replaced with tests of the actual injected service classes and infrastructure seam. A TypeORM subscriber observes the manager and active transaction across locking, writes, history and response queries; an injected late-failure transaction verifies complete rollback; real competing locks verify order. Existing compiled API, concurrency, retry, consent, history and compensation suites remain. The source architecture tests enforce TypeORM-only task persistence and no manual construction of injectable task classes.

See [task services and helpers](task-providers-and-helpers.md) for the current navigation, business glossary, operation lifecycle and small-change test recipes. The study above remains a dated record of the pre-implementation findings. Shorter function counts are not the acceptance criterion: services show the business sequence, helpers own recognizable jobs, and ordinary changes need not traverse capability registries or callback descriptors.

## Remaining task simplifications implemented — 13 November 2026

Implemented the follow-up sequence: normalize creation persistence inputs once; return explicit checklist snapshots; expose checklist locking as a named operation; compare named dependency facts; separate document targets/definitions/files; share transition policy using boolean work facts.

The legacy internal creation boundary now converts aliases into NewTaskInput while retaining the original request fingerprint. Ordinary form creation and branching use the same persistence vocabulary and saveTaskRecords. Initial form creation still writes its original history snapshot before wizard metadata. Checklist snapshots need no dynamic snake-case conversion or non-null assertions; lockChecklistEntry makes mutation locking explicit. Named dependency comparators keep unchanged edge identities, ignore property/list order and preserve duplicate counts. Starter and deliverable document entry points make the target explicit, with focused local helpers retaining deletion, revision and attachment order. Board capabilities and execution share the XState transition evaluator without fabricated attempt IDs; execution still returns real reopened-attempt identities.

These changes remove interpretation work rather than introducing a new abstraction layer. A junior changing document definitions can follow one explicit target and its definition writer; changing a dependency rule can inspect named endpoints/type/lag; changing capability policy follows the same rule used by execution. Transaction ownership, authorization, retries, lock order, accepted evidence and serialization boundaries remain visible and unchanged. The developer guide contains the corresponding navigation and compatibility notes. Automated regression results are recorded in progress.md; this remains a source-level readability assessment rather than a measured junior usability study.

## Follow-up junior task walkthrough — 13 November 2026

This is a fresh source-level assessment after the remaining simplifications were implemented. No production changes or runtime verification were performed for this study. Findings are readability opportunities, not demonstrated runtime defects. The ordinary concrete Nest services, TypeORM queries, explicit transactions and shared persistence should remain. Shorter functions alone are not the next goal.

### What still takes unnecessary effort

Priorities use the tech-debt rubric: impact and risk from 1–5, effort from 1–5, score = (impact + risk) × (6 − effort). Effort is relative, not a delivery estimate. Risk here means maintenance risk, not a proven security defect. The order favors visible, bounded improvements before changing persistence return shapes.

| Order | Improvement                                                                     | Impact / risk / effort | Score | Why it matters                                                                                  |
| ----- | ------------------------------------------------------------------------------- | ---------------------- | ----- | ----------------------------------------------------------------------------------------------- |
| 1     | Make schedule authorization explicit at call sites                              | 3 / 3 / 1              | 30    | A trailing true currently changes access requirements.                                          |
| 2     | Give definition, scheduling and reportee writes clear ownership                 | 5 / 3 / 3              | 24    | An ordinary field change currently requires following multiple writers and phases.              |
| 3     | Use one internal task snapshot vocabulary                                       | 3 / 2 / 2              | 20    | Task entities and checklist snapshots use camelCase while TaskAccess.task uses snake_case.      |
| 4     | Return created checklist identities rather than reconstructing them by position | 4 / 3 / 4              | 14    | Local-ID mapping currently relies on the ordering contract of another helper.                   |
| 5     | Name intermediate dependency lookups                                            | 2 / 1 / 1              | 15    | Nested map lookups obscure local IDs versus public UUIDs versus numeric persistence identities. |
| 6     | Explain replay-specific assignee checks with explicit branches                  | 3 / 3 / 3              | 18    | Repeated resolver calls have different purposes and must not be removed indiscriminately.       |

The score is a prioritization aid. Item 4 follows item 3 because its persistence/result changes need broader history and branch regression checks. Items 5 and 6 can be independent follow-ups; item 6 requires more behavioral care despite its score.

### 1. Remove the scheduling permission boolean

Current [scheduleTargetAccess](../src/tasks/queries/scheduling/schedule-access.ts) takes manage = false. Callers in [schedule-inputs.ts](../src/tasks/services/scheduling/schedule-inputs.ts) pass a final true. A junior must open the helper to know whether that means locking, including deleted records or authorization.

Proposed call:

```ts
const access = await scheduleTargetAccess(manager, projectId, kind, id, userId);
requireManager(access);
```

The query retains target resolution/read access and returns the same access object. The caller explicitly requires management at the same point before replay or mutation. Read-only callers keep only the first line. No new wrapper service or permission framework is needed. Check each current true call site, including dependency removal/planning, and retain its original authorization/error order.

### 2. Separate field ownership instead of adding orchestration

[createTaskRecords](../src/tasks/services/tasks/persist-task-form-creation.ts) calls saveTaskWizardDetails then saveSubmissionSchedulingInputs. The first already applies duration/earliest/manual dates; the second loads the task and assigns these fields again. It also sets branch description despite its scheduling name. Creation also resolves/saves assignment requests in the initial writer and again in the details writer. That may be an idempotent no-op, but identifying its purpose requires tracing both writers.

Both creation and edit pass a copied task input with reporteeMembershipId overwritten to undefined. [completeTaskSubmission](../src/tasks/services/shared/complete-task-submission.ts) later calls saveTaskWizardDetails again using only reporteeMembershipId. That broad writer still loads/saves the task and runs classification handling to do one specific job.

Prefer a shared saveTaskDefinitionFields helper for the actual definition patch, a focused changeTaskReporteeFromMembership helper for the existing completion phase, and a saveChecklistSchedulingInputs helper that only enriches checklist rows. Put the shared definition helper in services/shared rather than having edit import an apparently creation-only writer. Use a narrow explicit input type so callers need not suppress reportee fields with object spreads. Keep field-specific assignments and named relation resolution; do not introduce a generic assign-everything updater.

Proposed business sequence, illustrating responsibility rather than a drop-in patch:

```ts
await saveTaskDefinitionFields(manager, projectId, taskId, input.task, userId);
await saveChecklistSchedulingInputs(manager, createdEntries, input.checklists);
// At the existing completion phase, before final scheduling:
await changeTaskReporteeFromMembership(
  manager,
  projectId,
  taskId,
  membershipId,
);
```

Do not move all form fields into initial saveTaskRecords: TASK_CREATED intentionally captures the earlier snapshot. Preserve reportee timing, assignment consent/retry behavior, null/omission semantics and exact domain events. Characterize actual writes and resulting history before eliminating a repeated save.

### 3. Finish the internal snapshot vocabulary

[requireTaskAccess](../src/tasks/queries/shared/access.ts) converts a camelCase TypeORM entity into [TaskRow’s current successor](../src/tasks/interfaces/task-access-snapshot.interface.ts), using parent_task_id, reportee_user_id and deleted_at. Task update/structure rules then use these names, while ChecklistSnapshot and public response objects use camelCase. TaskRow.description is also unknown even though the Task entity uses the explicit JsonValue type.

Prefer an explicit TaskAccessSnapshot interface with parentTaskId, reporteeUserId, deletedAt and description: JsonValue. Example:

```ts
if (patch.task?.parentTaskId !== access.task.parentTaskId) {
  // Existing guarded move logic.
}
```

This is an internal vocabulary change. Keep public UUID fields, audit payloads, retry hashes and readonly SQL projections unchanged. Check consumers outside tasks before changing the access result, since shared query exports may have external consumers. Do not return an unrestricted entity as a shortcut around serializers.

### 4. Stop reconstructing creation identities from order

[saveTaskRecords](../src/tasks/services/tasks/save-new-task-records.ts) creates checklist rows but returns only the task. Later saveSubmissionSchedulingInputs re-reads rows ordered by rank/id, matches entries[rank] with input.checklists.entries(), then constructs localId → UUID. This currently follows the generated rank convention, but the dependency is implicit across helpers. The loop variable rank is actually an array index.

Prefer returning the created checklist identities in input order from the persistence helper. Create/form orchestration can zip those explicit identities to form local IDs and use the same mapping for scheduling, dependencies and deliverables. Conceptually:

```ts
const { task, checklistEntries } = await saveTaskRecords(manager, command);
const checklistIds = mapCreatedChecklistIds(input.checklists, checklistEntries);
```

Use one named result interface, not an injected writer class or generalized result framework. Keep legacy wrappers returning their existing public shapes and preserve UUID generation, ranks, event snapshots and branch behavior. Start with ordinary/branch identity-order regressions; this is a moderate refactor rather than a cosmetic rename.

### 5. Name identity conversion steps locally

linkSubmissionDependencies currently embeds entriesById.get(requireFound(entryIds.get(edge.predecessor))) inside requireFound(...).pkid. Three identity representations appear inside one expression.

Equivalent clearer code within the existing loop:

```ts
const predecessorId = requireFound(entryIds.get(edge.predecessor));
const predecessor = requireFound(entriesById.get(predecessorId));
const successorId = requireFound(entryIds.get(edge.successor));
const successor = requireFound(entriesById.get(successorId));
```

The insertion then assigns predecessor: { pkid: predecessor.pkid } and successor likewise. Rename the maps localIdToChecklistId and checklistsById if it helps at this boundary. This needs local variables, not another family of helper files. Retain lookup order and requireFound failures.

### 6. Distinguish lookup, current validation and replay validation

[preflightTaskSubmission](../src/tasks/services/shared/submission-transactions.ts) calls resolveTaskAssignees before replay for explicit user selectors and again after a fresh miss. lockAndReplayTaskSubmission resolves users before locking to discover lock targets, then resolves explicit users again after the project lock. These calls look redundant but do not all serve the same purpose.

An explicit preflight branch can resolve direct-user selectors before replay, return any replay, and resolve membership selectors only on a fresh miss. In final persistence, keep pre-lock identity discovery and post-lock current-state validation separate and visibly named/commented. Do not cache a preflight result across upload staging or remove post-lock checks. Preserve the current difference in replay checks for legacy membership selectors rather than silently broadening authorization behavior. Verify disabled assignees, membership revocation, ambiguous selectors, error precedence and concurrent replay before changing these branches.

### Necessary concepts to keep

A junior should learn Nest modules/controllers/injected services, DTO validation, async TypeORM operations, named relations and transaction managers. The application must explain accepted assignment versus pending offer, owning reportee, branching, derived progress and immutable evidence. Authorization before replay, sorted identity locks before project locks, final checks after uploads, atomic history/receipts/delivery and upload compensation are necessary reliability rules. Their repetition at different transaction phases is not automatically duplication.

Keep the current explicit create/edit workflows; replacing them with a generic callback executor would reintroduce navigation work. Preserve separate serializers/entities/interfaces required by repository rules. Keep measureTaskEdit and legacy normalization contained and covered: replacing the historical byte boundary with JSON.stringify(patch) would change accepted requests. Keep ordinary if-statements for omitted/null values instead of reflective field setters. Specialized scheduling algorithms need domain documentation and focused tests, not a forced beginner-level rewrite.

### Acceptance and verification

Use the sequence above in small changes. For field ownership/created identities, verify root and branch creation history, assignment consent, reportee timing, local dependency/document ownership, null/omitted edits and retry hashes. For access changes, preserve exact permission/error order and current authorization before replay. Then run typecheck, lint, build, serializer/API/frontend-reference checks, unit/compiled HTTP privacy, and disposable PostgreSQL concurrency/rollback/API suites. No runtime suites were rerun for this documentation-only assessment; previous implementation results remain separately dated in progress.md. A walkthrough with a real junior would still be needed to measure onboarding improvement.

## Applied task navigation and follow-up study — 13 November 2026

Applied the agreed role-first layout with tasks/checklists/comments/scheduling/views business groups. Moved HTTP/action files out of creation/updates/structure into the tasks groups, checklist transaction workflows into services/checklists, transaction helpers into services/shared, and database classification/dependency/schedule reads into queries. Kept pure transformations under helpers and pure policies/calculations under grouped rules. Enum-like string unions live in enums, fixed request/event metadata and limit ceilings in constants. providers/ documents the genuine custom-binding seam; TasksModule still registers ordinary concrete services without token wrappers. Updated source/test consumers and documentation links, including the main bootstrap reference to the runtime submission-limit reader.

Implemented all six follow-up findings. Scheduling permission checks are explicit. Definition, assignment, labels, checklist scheduling and reportee persistence have separate named owners, with the original initial history and final reportee phase preserved. TaskAccessSnapshot uses camelCase and JsonValue. The shared writer returns created checklist identities directly in input order, and form steps consume that mapping. Dependency linking names each identity conversion. Preflight avoids a redundant fresh explicit-user resolution while retaining final lock-target discovery, current-state revalidation and authorization-before-replay. Extracted TaskUpdate into interfaces so a pure helper does not import its type from a service implementation.

Fresh disposable integration regressions verify checklist identity mapping when rank order differs, initial versus completed history snapshots, reportee changes during create/edit, one assignment offer and disabled explicit assignees on replay. Existing branch/document/dependency/retry/rollback/consent/concurrency tests remain the behavioral baseline. Full verification results are recorded in progress.md. No schema or public contract change was intended.

## Task-module naming study — 13 November 2026

### Conclusion and scope

The user's proposed I prefix is a reasonable repository convention for actual TypeScript interfaces. Adopt it together with names that describe the data's role. ITask would distinguish an interface from Task but would not distinguish a task access snapshot, persistence input, form patch or calculation node. Do not create ITask merely to mirror the entire entity. This is a naming study only; no source identifier, public property, runtime behavior or generator was changed.

Inspected declarations throughout controllers, DTOs, services, queries, rules, helpers, entities, interfaces, enums, constants, provider guidance and generated serializers, plus representative boundary/local-variable usage. An AST scan excluding .spec.ts files found **51 interface declarations**, **54 DTO classes**, **14 entity classes**, **11 service classes**, **10 controller classes**, **62 serializer classes**, one module class and one custom validator class. There are **9 type aliases** and no TypeScript enum declarations. All 51 interfaces currently lack an I prefix. All 54 DTO classes already end in Dto. TaskDescriptionValidator lives beside DTO validation but is a validator, so it correctly does not end in Dto. Counts describe the current source, not missing features or a usability measurement.

There is one exact interface/class declaration collision: ScheduleResult. The entity represents one persisted schedule-result row; the interface represents the complete calculation output containing project finish and item results. saveScheduleRun currently aliases the interface to CalculationResult to disambiguate them. Repeated local names across separate files are not collisions in themselves: result, access, task and entry are often adequate in a short, single-purpose function. The problem is ambiguity when several representations meet in the same scope.

### Proposed naming convention

| Category                            | Convention                                                                  | Example                                                           | Boundary                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Actual interface declaration        | I + domain + role, PascalCase                                               | ITaskAccessSnapshot, ITaskPersistenceInput                        | Type-only internal contract. Do not prefix imported third-party or other-module interfaces as part of a task-only migration. |
| Request DTO class                   | Action/domain + Dto                                                         | EditTaskSubmissionDto; variable editTaskDto                       | Retain decorators and runtime class identity; do not add I to a class.                                                       |
| Entity class                        | Existing domain name; optional local Entity alias when representations meet | import { Task as TaskEntity }; variable taskEntity                | Retain actual TypeORM entity class names, relationship target strings and tables during a naming-only change.                |
| Type alias / discriminated union    | Domain + meaningful role, without I                                         | TaskUpdateCommand, ChecklistActionCommand, TaskDocumentTarget     | A union is not an interface. Do not convert unions into interfaces to satisfy a prefix.                                      |
| Domain string-value union           | Domain-specific name, without I or E                                        | ChecklistStage, DependencyType                                    | Current enums/ files contain unions; do not pretend they are runtime enums or change literal values.                         |
| Injected service                    | Domain + responsibility + Service                                           | TaskCreationService; property taskCreationService                 | Use a concrete service class, not an I-prefixed forwarding abstraction.                                                      |
| Controller                          | Domain + responsibility + Controller                                        | TaskCreationController                                            | Preserve explicit public operation IDs if a later class/method rename is authorized.                                         |
| Serializer                          | Existing reviewed name + Serializer                                         | TaskResponseSerializer                                            | Generated security allowlists remain generator-owned; do not hand-rename generated classes/files.                            |
| Constant                            | SCREAMING_SNAKE_CASE for fixed policy/config values                         | TASK_SUBMISSION_LIMITS                                            | Preserve persisted event/request-name string values. Query relation-selection descriptors may remain descriptive camelCase.  |
| Pure helper / query / rule function | Verb + precise business object                                              | mapCreatedChecklistIds, readTaskForm, evaluateChecklistTransition | Make return kind or important effects discoverable; avoid getData/process/handle.                                            |
| Custom provider / token             | Descriptive provider binding; uppercase injection token                     | taskScannerProvider, TASK_SCANNER                                 | Only if a genuine binding exists; do not fabricate a provider for naming consistency.                                        |

An interface's I identifies its declaration category; its remaining name identifies its purpose. Dto, Entity, Snapshot, Input, Patch, Command, Context, Result and Row must have stable meanings rather than being interchangeable suffixes:

- Dto: decorated HTTP request class. No response/entity class should be renamed to Dto just for visual consistency.
- Input: normalized data accepted by a particular internal operation. Use PersistenceInput or CalculationInput when several inputs coexist.
- Patch: optional requested definition changes; retain omission/null semantics.
- Command: one requested operation. A discriminated union command remains a type alias without I.
- Entity: a TypeORM object when a local name or import alias needs to distinguish it.
- Snapshot: a projected view at a particular point, not an entity to save.
- Row: a deliberate query/boundary projection, including existing snake_case representations. Naming cleanup does not authorize changing these field keys.
- Context: named facts needed by an operation, not a bag of arbitrary dependencies or callbacks.
- Result: a complete operation/calculation outcome. Use a domain qualifier where result could mean a row, driver result or use-case response.

### Concrete findings and examples

**1. Scheduling has an actual declaration collision. High priority, small-to-medium effort.**

The current [schedule persistence file](../src/tasks/services/scheduling/save-schedule-results.ts) imports the entity ScheduleResult and aliases interface ScheduleResult as CalculationResult. Proposed:

```ts
import { ScheduleResult as ScheduleResultEntity } from '../../entities/schedule-result.entity.js';
import type { IScheduleCalculationResult } from '../../interfaces/schedule-calculation-result.interface.js';

// Inside the existing operation:
const scheduleResultEntity = new ScheduleResultEntity();
// calculationResult: IScheduleCalculationResult is the complete algorithm output.
```

The import alias preserves actual entity metadata. Renaming the interface to IScheduleCalculationResult says more than IScheduleResult because it distinguishes one stored item from the complete calculation. No entity/table/schema rename is needed.

**2. UUID arrays are named as if they contain user objects. High priority, small effort.**

[replaceTaskAssignments](../src/tasks/services/tasks/task-update-records.ts) assigns resolveTaskAssignees to users, but the return type is string[]. The same file calls a resolved UUID reportee and then names the loaded reportee entity user. Proposed local-only edits:

```ts
const assigneeUserIds = await resolveTaskAssignees(
  manager,
  projectId,
  assignTaskDto,
);
await saveAssignmentRequests(
  manager,
  projectId,
  taskId,
  actorUserId,
  assigneeUserIds,
);

const [reporteeUserId] = await resolveMemberships(manager, projectId, [
  reporteeMembershipId,
]);
// Retain the existing missing/active-member checks here.
const reporteeUserEntity = requireFound(
  await manager.findOne(User, {
    select: { id: true, pkid: true },
    where: { id: reporteeUserId },
  }),
);
```

UUID names should distinguish actorUserId, assigneeUserIds, reporteeUserId, membershipId and checklistItemId. Keep public UUID suffix Id as established in this repository; do not invent TaskId wrapper objects or branded identity types solely for this naming pass. Numeric identity locals, when necessary, should say taskPkid or checklistPkid. In entity writes retain the actual named relation and pkid property.

**3. Creation orchestration has several different payloads with generic names. High priority, medium effort.**

[TaskCreationService.createTask](../src/tasks/services/tasks/task-creation.service.ts) combines input (TaskSubmissionDto), files (buffers), metadata (validated file metadata), request (retry comparison payload), context (scope/security facts), uploads (stored-file metadata), changes (new task/activity facts) and result (the outer operation response). All are valid values; their roles should be visible when read together.

Proposed local vocabulary, keeping existing runtime DTO classes:

```ts
async createTask(
  projectId: string,
  actorUserId: string,
  createTaskDto: TaskSubmissionDto,
  uploadFiles: ITaskUploadFile[],
) {
  const uploadMetadata = validateTaskSubmission(createTaskDto, uploadFiles, readTaskSubmissionLimits());
  const retryPayload = createTaskRequest(createTaskDto, uploadMetadata);
  // formOperationContext: ITaskFormOperationContext
  // stagedFiles: IStagedTaskFile[]
  // persistenceChanges: ITaskPersistenceChanges
  // creationResult: the completed use-case response
  // attemptedStorageKeys: keys eligible for the existing compensation flow
}
```

This is a vocabulary sketch, not a replacement implementation. The existing transaction, upload, replay and compensation sequence must remain intact. retryPayload is not named requestHash because it is an object that the retry infrastructure hashes; misleadingly calling it a hash would create a new ambiguity. In controllers, request remains suitable for the Express request, while requestDto identifies its validated body.

**4. Interface names conceal whether data is an entity, input, identity or collection. High priority, medium effort.**

NewTaskInput becomes ITaskPersistenceInput, TaskRecordInput becomes ILegacyTaskCreationInput, CreatedChecklistEntry becomes ICreatedChecklistIdentity (it contains id only), ScheduleOutput becomes IScheduledWorkItem (one item, not the entire result), TaskSubmissionFile becomes ITaskUploadFile and UploadedTaskFile becomes IStagedTaskFile. These rename roles without changing shapes or copying entities into new interfaces. See the complete mapping below.

ChecklistEntryState carries actual status/attempt UUIDs; ChecklistWorkState carries boolean facts used by shared policy. IChecklistExecutionState versus IChecklistWorkFacts makes this distinction explicit while preserving the shared transition rule. GanttResultRow, PlanningProject and SubmissionRow remain recognizable boundary rows, with domain-qualified names rather than a blanket conversion to Snapshot.

**5. Internal properties can be more misleading than the outer type. Medium priority, medium effort.**

[TaskSubmissionContext.task](../src/tasks/interfaces/task-form-operation-context.interface.ts) is not a Task entity or a full task DTO. It contains assignee/reportee selections and a manual schedule reason. A later internal cleanup can call it taskSelections and name the outer interface ITaskFormOperationContext. [TaskDetailsData](../src/tasks/interfaces/task-details-read-data.interface.ts) mixes a task entity, access snapshot, checklist entities and read projections. Prefer taskEntity, taskAccess, visibleTaskEntities, checklistEntities and assignmentEntities in the internal read bundle when several are used in the same mapper. Public current/receipt and task response keys remain unchanged.

Review each internal property separately before renaming: an internal object may also be passed directly to a saved result, audit event or serializer. A textual replacement of every property named task, input or result is unsafe.

**6. Maps need value/key names, and arrays/sets need content names. Medium priority, small effort.**

In dependency/document code, prefer checklistIdByLocalId for Map<localId, UUID>, checklistEntityById for Map<UUID, Checklist> and documentEntityById for stored document maps. visibleTaskIds identifies a Set of UUIDs; visibleTaskEntities identifies loaded Task objects. ids and rows can remain in a short scoped lookup when only one identity/object kind exists. An insertion driver result should be insertResult; a loaded database entity should not share that local name.

**7. DTOs already follow the suffix rule, but some action/domain names remain broad. Medium priority; defer public-sensitive renames.**

TaskSubmissionDto is a task-form creation DTO, whereas ChecklistSubmission is an execution-attempt entity. Use createTaskDto and checklistAttemptEntity locally to remove this ambiguity now. A future class rename to CreateTaskDto would be clearer, but must account for generated Swagger schema references and consumers; it is not part of a safe internal-prefix-only change. Likewise ReviewNoteDto, RevisionDto, ChangePlanningDto and ChangeCalendarDto could be qualified as ChecklistReviewNoteDto, TaskRevisionDto, ChangeProjectPlanningDto and ChangeProjectCalendarDto when deliberately reviewing API generation.

TaskSubmissionInput is a type alias for TaskSubmissionDto in the DTO source. It hides the Dto category without introducing a new representation. Search all consumers before removing it; prefer the actual DTO name for that shape, or a genuinely separate named internal interface only if it has a distinct role. Do not manufacture an interface for each DTO to enforce visual symmetry.

**8. Injected property and function names should reveal responsibilities. Medium priority, small-to-medium effort.**

TaskEditWizardController injects service and forms; SchedulePlanningController injects service and scheduling. Prefer taskUpdateService, taskFormService, schedulePlanningService and schedulingService when multiple dependencies meet. Standardize database rather than mixing db/database within task services. Keep manager for the transaction EntityManager; tx is not clearer here. Small mathematical loops may keep index, edge and item.

Pure createTaskRequest/buildTaskRequest can eventually become buildTaskFormRetryPayload/buildLegacyTaskRetryPayload. Distinguish persistence helpers by responsibility rather than similar singular/plural names: createTaskRecord creates one entity; saveTaskRecords writes the aggregate's records; createTaskRecords coordinates the form's related records. Candidate names are insertTaskEntity, saveNewTaskRecords and persistTaskFormCreation, subject to preserving their actual effects and complete call-site updates. Avoid changing established public action names or persisted event strings to match these internal verbs.

**9. Generated serializer names and historical operation IDs require a separate policy. Lower priority for this pass.**

Serializer classes consistently end in Serializer. Long nested names can be cumbersome, but they identify reviewed shapes. They are generated from contracts/operation metadata. Do not manually rename or relocate generated outputs: the generator would restore its chosen names/groups. Public operation IDs and event/request-name string literals remain stable even when local class imports are aliased or internal interfaces gain I. The study does not authorize a public contract change or a cross-repository naming migration.

### Complete proposed interface mapping

Every actual interface receives I. Semantic changes are proposed where they identify a real role; keep the current shapes, UUID boundaries and transaction semantics. The names below are a reviewable migration inventory, not implemented declarations. A simple I-prefix-only pass can precede the semantic renames if smaller diffs are preferred.

| Current interface                                                                               | Proposed interface           |
| ----------------------------------------------------------------------------------------------- | ---------------------------- |
| [ActionCapability](../src/tasks/interfaces/action-capability.interface.ts)                      | IActionCapability            |
| [ActiveStatus](../src/tasks/interfaces/active-checklist-status.interface.ts)                    | IActiveChecklistStatus       |
| [ChecklistActionActor](../src/tasks/interfaces/checklist-action-actor.interface.ts)             | IChecklistActionActor        |
| [ChecklistActionContext](../src/tasks/interfaces/checklist-action-context.interface.ts)         | IChecklistActionContext      |
| [ChecklistBranchContext](../src/tasks/interfaces/checklist-branch-context.interface.ts)         | IChecklistBranchContext      |
| [ChecklistDependencyValue](../src/tasks/interfaces/checklist-dependency-value.interface.ts)     | IChecklistDependencyValue    |
| [ChecklistEditContext](../src/tasks/interfaces/checklist-edit-context.interface.ts)             | IChecklistEditContext        |
| [ChecklistEditPlan](../src/tasks/interfaces/checklist-edit-plan.interface.ts)                   | IChecklistEditPlan           |
| [ChecklistEntryState](../src/tasks/interfaces/checklist-execution-state.interface.ts)           | IChecklistExecutionState     |
| [ChecklistEntryTransition](../src/tasks/interfaces/checklist-transition-result.interface.ts)    | IChecklistTransitionResult   |
| [ChecklistSnapshot](../src/tasks/interfaces/checklist-snapshot.interface.ts)                    | IChecklistSnapshot           |
| [ChecklistWorkState](../src/tasks/interfaces/checklist-work-facts.interface.ts)                 | IChecklistWorkFacts          |
| [CreatedChecklistEntry](../src/tasks/interfaces/created-checklist-identity.interface.ts)        | ICreatedChecklistIdentity    |
| [CreatedTaskRecords](../src/tasks/interfaces/created-task-records.interface.ts)                 | ICreatedTaskRecords          |
| [GanttResultRow](../src/tasks/interfaces/gantt-query-row.interface.ts)                          | IGanttQueryRow               |
| [HierarchyTask](../src/tasks/interfaces/task-hierarchy-node.interface.ts)                       | ITaskHierarchyNode           |
| [NewTaskDependency](../src/tasks/interfaces/task-dependency-input.interface.ts)                 | ITaskDependencyInput         |
| [NewTaskInput](../src/tasks/interfaces/task-persistence-input.interface.ts)                     | ITaskPersistenceInput        |
| [PlanningProject](../src/tasks/interfaces/project-planning-row.interface.ts)                    | IProjectPlanningRow          |
| [ProgressChecklistEntry](../src/tasks/interfaces/checklist-progress-input.interface.ts)         | IChecklistProgressInput      |
| [ProgressTask](../src/tasks/interfaces/task-progress-input.interface.ts)                        | ITaskProgressInput           |
| [ProjectAccess](../src/tasks/interfaces/project-access.interface.ts)                            | IProjectAccess               |
| [ProjectProgress](../src/tasks/interfaces/project-progress.interface.ts)                        | IProjectProgress             |
| [ScheduleCalculationContext](../src/tasks/interfaces/schedule-calculation-context.interface.ts) | IScheduleCalculationContext  |
| [ScheduleDependency](../src/tasks/interfaces/schedule-dependency.interface.ts)                  | IScheduleDependency          |
| [ScheduleEdge](../src/tasks/interfaces/expanded-schedule-edge.interface.ts)                     | IExpandedScheduleEdge        |
| [ScheduleInput](../src/tasks/interfaces/schedule-calculation-input.interface.ts)                | IScheduleCalculationInput    |
| [ScheduleOutput](../src/tasks/interfaces/scheduled-work-item.interface.ts)                      | IScheduledWorkItem           |
| [ScheduleResult](../src/tasks/interfaces/schedule-calculation-result.interface.ts)              | IScheduleCalculationResult   |
| [ScheduleTarget](../src/tasks/interfaces/schedule-target.interface.ts)                          | IScheduleTarget              |
| [StatusRow](../src/tasks/interfaces/checklist-status-row.interface.ts)                          | IChecklistStatusRow          |
| [SubmissionRow](../src/tasks/interfaces/checklist-attempt-row.interface.ts)                     | IChecklistAttemptRow         |
| [TaskAccess](../src/tasks/interfaces/task-access.interface.ts)                                  | ITaskAccess                  |
| [TaskAccessSnapshot](../src/tasks/interfaces/task-access-snapshot.interface.ts)                 | ITaskAccessSnapshot          |
| [TaskCreationContext](../src/tasks/interfaces/task-creation-context.interface.ts)               | ITaskCreationContext         |
| [TaskCreationOptions](../src/tasks/interfaces/task-creation-options.interface.ts)               | ITaskCreationOptions         |
| [TaskDefinitionPatch](../src/tasks/interfaces/task-definition-patch.interface.ts)               | ITaskDefinitionPatch         |
| [TaskDependencyValue](../src/tasks/interfaces/task-dependency-value.interface.ts)               | ITaskDependencyValue         |
| [TaskDetailsData](../src/tasks/interfaces/task-details-read-data.interface.ts)                  | ITaskDetailsReadData         |
| [TaskDocumentEditContext](../src/tasks/interfaces/task-document-edit-context.interface.ts)      | ITaskDocumentEditContext     |
| [TaskProgress](../src/tasks/interfaces/task-progress.interface.ts)                              | ITaskProgress                |
| [TaskRecordInput](../src/tasks/interfaces/legacy-task-creation-input.interface.ts)              | ILegacyTaskCreationInput     |
| [TaskSourceReference](../src/tasks/interfaces/task-document-source-reference.interface.ts)      | ITaskDocumentSourceReference |
| [TaskSubmissionChanges](../src/tasks/interfaces/task-persistence-changes.interface.ts)          | ITaskPersistenceChanges      |
| [TaskSubmissionContext](../src/tasks/interfaces/task-form-operation-context.interface.ts)       | ITaskFormOperationContext    |
| [TaskSubmissionFile](../src/tasks/interfaces/task-upload-file.interface.ts)                     | ITaskUploadFile              |
| [TaskSubmissionLimits](../src/tasks/interfaces/task-form-limits.interface.ts)                   | ITaskFormLimits              |
| [TaskWriteCommand](../src/tasks/interfaces/task-write-command.interface.ts)                     | ITaskWriteCommand            |
| [Timing](../src/tasks/interfaces/schedule-timing.interface.ts)                                  | IScheduleTiming              |
| [UploadedTaskFile](../src/tasks/interfaces/staged-task-file.interface.ts)                       | IStagedTaskFile              |
| [WorkingCalendar](../src/tasks/interfaces/working-calendar.interface.ts)                        | IWorkingCalendar             |

Type aliases do not receive I. Proposed improvements are Stage → ChecklistStage, ChecklistAction → ChecklistActionCommand, TaskUpdate → TaskUpdateCommand, TargetKind → ScheduleTargetKind and local Definition → TaskDocumentEditInput (a union of DTO classes). ActiveStage and TaskDocumentTarget are already descriptive enough in their current scopes. Keep literal values unchanged. TaskSubmissionInput should retain the Dto name or be removed after consumer review, rather than becoming a false I-prefixed interface.

### Files, imports and variables

If adopting explicit file-role suffixes, use task-access.interface.ts for ITaskAccess, task.entity.ts for the existing Task entity, task-update.type.ts for a command union, and the existing .dto.ts/.service.ts/.controller.ts convention. Do not also prefix the filename with i-; the folder, suffix and declaration provide enough information. Pure functions keep descriptive verb filenames such as map-created-checklist-ids.ts and read-task-form.ts. This suffix migration is optional and lower priority than declaration/local-variable clarity; keep direct .js ESM imports and update intentional re-exports.

Use import type for interfaces and type aliases; DTOs/entities/services/serializers needed at runtime use normal imports. Do not change a Nest runtime DTO import to type-only during automated renaming. Variables remain camelCase without I prefixes: taskAccess: ITaskAccess, taskEntity: TaskEntity, createTaskDto: TaskSubmissionDto. Prefixes encode declaration categories, not variable names.

A useful checklist at a boundary is: can the reader distinguish the request, normalized input, authorized snapshot, entity, raw query row and returned result without hovering every variable? Naming should answer that while preserving short, ordinary algorithm-local names. Do not append Interface/Model/DataObject to every name or rename every task local to taskEntity where no competing representation exists.

### Priority and phased migration

Relative scores use impact/risk/effort from 1–5 and (impact + risk) × (6 − effort). Risk denotes maintenance ambiguity, not a demonstrated runtime defect. Effort is relative rather than a time estimate.

| Priority | Change                                                                                    | Impact / risk / effort | Score |
| -------- | ----------------------------------------------------------------------------------------- | ---------------------- | ----- |
| 1        | Clarify UUID/entity/DTO/retry-payload locals in mixed service/query scopes                | 5 / 3 / 2              | 32    |
| 2        | Resolve ScheduleResult collision and clarify aggregate versus item/identity types         | 4 / 3 / 2              | 28    |
| 3        | Apply the I-interface convention and update direct imports/re-exports using the inventory | 4 / 2 / 2              | 24    |
| 4        | Align injected dependency names, internal context properties and helper verbs             | 3 / 2 / 3              | 15    |
| 5        | Optional interface/type file suffixes; separately review public DTO/generated names       | 2 / 2 / 4              | 8     |

First establish this small vocabulary and preserve the public/legacy boundary list. Then rename internal interfaces and resolve the scheduling collision in a mechanical compiler-checked pass. Next improve locals/properties in creation/editing, schedule persistence, assignment operations, document replacement and response assembly. Keep changes reviewable by responsibility. Finally consider optional filenames and public-sensitive names separately; no provider framework, new wrapper types, new entities or DTO/entity conversion layer is needed.

For implementation, require no new runtime behavior and no changes to routes, operation IDs, schema names unless a separate contract change is explicitly requested, JSON keys, SQL columns, TypeORM relation targets, UUIDs, audit snapshots, retry payload fingerprints, authorization, locks or compensation. Cross-feature consumers must import the renamed task interface without triggering a cross-feature naming rewrite. Avoid deprecated duplicate interface aliases as a permanent second vocabulary; update callers deliberately.

Verify with typecheck, lint, clean build, serializers generate/check, API-contract/frontend-reference checks, unit/compiled HTTP privacy and all disposable integration/concurrency suites. Add behavioral tests only where a changed boundary risks behavior; do not add tests asserting that every local variable has a preferred spelling. An AST naming lint check for actual task interfaces/DTOs could enforce the accepted convention later, with the validator/type-alias exceptions explicit. No runtime checks were rerun for this documentation-only study. Its evidence is declaration/source inspection, not measured junior onboarding performance.

## Task naming study implemented — 13 November 2026

Applied the complete 51-interface mapping with I-prefixed domain/role names and .interface.ts source files. Updated direct references, tests and intentional task re-exports without retaining old interface aliases or renaming other modules' own contracts. Renamed the selected internal unions to ChecklistStage, ChecklistActionCommand, TaskUpdateCommand, ScheduleTargetKind and TaskDocumentEditInput without converting them to interfaces or runtime enums. Scheduling now distinguishes IScheduleCalculationResult from the persisted ScheduleResult entity through an explicit local Entity alias.

Clarified mixed-boundary locals across creation/editing, assignment/reportee operations, document replacement, upload/retry/completion, task reads and scheduling persistence. DTO variables carry Dto names; UUID collections, loaded entities, map keys/values, staged files, attempted storage keys and retry payloads/results have explicit roles. Injected service properties identify their concrete responsibility and task services consistently name Database dependencies database. Internal ITaskFormOperationContext.taskSelections and ITaskDetailsReadData's entity/read fields clarify shape ownership without changing HTTP/audit/retry properties. Persistence helpers and pure retry-payload builders have distinct action names.

Kept actual DTO/entity/controller/service/serializer classes and their runtime metadata. In particular, the existing TaskSubmissionInput alias remains because it is referenced in exported API schemas. No public DTO property, route, operation ID, serializer field, table, entity relation target, event/request string or fingerprint shape was deliberately changed. Current developer navigation uses the new names; dated studies above retain the original inventory. Exact API-artifact and automated behavior verification is recorded in progress.md.

## Intermittent task HTTP 404 root cause — 13 November 2026

The unexpected 404s came from the HTTP test transport, not task authorization, task persistence or missing database rows. The fixture called app.init() but left its native server unbound. Supertest's installed serverAddress implementation then repeatedly started that server with listen(0), obtained an IPv6 wildcard (::) address and sent its client request to IPv4 127.0.0.1. In this environment some allocated ports returned an empty text/html 404 on the IPv4 path without reaching the test server. The application's ErrorFilter did not observe those responses; its deliberate NOT_FOUND permission failures still followed the normal guarded path.

A minimal native Node HTTP server, without NestJS, TypeORM, authentication or a database, reproduced the same failure on request index 754: bound address :: (IPv6), client URL 127.0.0.1, status 404, empty text/html body, and zero requests received by the owned server for that probe. A matching 5,000-allocation experiment with explicit 127.0.0.1 listeners delivered every request to the owned server. This establishes the address-family/auto-listener boundary as the cause of the observed test failures; no claim is made about the host's lower-level IPv4 interception or port-routing implementation.

The shared [startHttpTestApplication](../test/support/start-http-test-application.ts) helper now awaits application.listen(0, '127.0.0.1') before any Supertest request. The kernel selects a free IPv4 port and each fixture keeps that one listener until application.close(). All six HTTP fixture applications use the helper: task submissions, task API readiness, task HTTP contracts, general HTTP, Swagger and serializer privacy. Supertest therefore uses an already-bound matching IPv4 listener and no longer starts/stops an implicit listener per request.

The deterministic [listener regression](../test/http-test-listener.spec.ts) failed with the old init-only behavior (server.address() was null). It passes with the helper and verifies actual sequential/concurrent marker requests, request ownership/count, stable address across requests, a legitimate unknown-route 404 and final listener closure. Existing permission denials, immutable evidence, transactions, retries and production startup remain unchanged. Temporary filters, tracing, broad assertion replacements and stress code were removed; verification results are recorded in progress.md.
