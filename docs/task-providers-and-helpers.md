# Task services and helpers

This guide describes the current implementation after the 13 November 2026 readability follow-up. Its filename is retained for existing documentation links. The earlier fixed set of fifteen symbol/value capability providers has been deliberately replaced with ordinary Nest service injection.

## Navigate by responsibility

TasksModule remains the only task feature module. Its role folders use the same business groups—tasks, checklists, comments, scheduling and views—where needed. Task creation/editing/structure now live together under the tasks group; there is no separate workflows/ directory. Small role folders stay flat.

```text
src/tasks/
  tasks.module.ts
  controllers/{tasks,checklists,comments,scheduling,views,shared}/
  dtos/{tasks,checklists,comments,scheduling,views,shared}/
  services/{tasks,checklists,comments,scheduling,views,shared}/
  queries/{tasks,checklists,comments,scheduling,views,shared}/
  rules/{tasks,checklists,scheduling}/
  helpers/{tasks,shared}/
  enums/
  constants/
  providers/
  entities/
  interfaces/
  serializers/{tasks,checklists,comments,scheduling,views,shared}/
```

| Folder      | Find this responsibility here                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| controllers | Routes, HTTP payload decoding and uploads.                                                                                                          |
| dtos        | Concrete request-validation classes.                                                                                                                |
| services    | Injected use-case services, transaction orchestration and focused writes. Only injected classes use .service.ts.                                    |
| queries     | Manager-scoped database reads and explicit response assembly. Locking reads may remain here; they do not perform domain writes.                     |
| rules       | Pure domain decisions and scheduling calculations.                                                                                                  |
| helpers     | Small supporting transformations with no database access or domain policy; for example, mapping created checklist IDs.                              |
| enums       | Domain value types such as ChecklistStage and DependencyType. Existing string unions remain unions, preserving assignability and runtime contracts. |
| constants   | Fixed request/event names and submission-limit ceilings. Runtime environment reading remains a named service helper.                                |
| providers   | Genuine custom Nest bindings and tokens. See its README: no custom binding is currently needed, so ordinary services remain registered directly.    |
| entities    | One mapped table per TypeORM entity.                                                                                                                |
| interfaces  | Explicit internal contracts, one named interface per file, including access snapshots and created-record results.                                   |
| serializers | Explicit reviewed public response allowlists and audit facts.                                                                                       |

A route change starts in controllers, a stored-field change in services plus entities, a read change in queries, a decision change in rules, an input change in dtos and a public-field change in serializers. Use direct source imports. Do not introduce nested Nest modules or another generic operation framework. Feature-shared code stays in services/shared or helpers/shared according to its responsibility; genuinely cross-feature infrastructure stays outside tasks.

## Field and identity ownership

[saveNewTaskRecords](../src/tasks/services/tasks/save-new-task-records.ts) writes the initial task, offers, checklist rows and dependencies once for ordinary and branch creation. It returns a ICreatedTaskRecords result containing the task and created checklist UUIDs in input order. Form orchestration builds localId → UUID from that result, rather than re-reading and matching rows by sorted rank. [saveChecklistSchedulingInputs](../src/tasks/services/tasks/task-submission-records.ts) only enriches those checklist rows.

[saveTaskDefinitionFields](../src/tasks/services/shared/save-task-definition-fields.ts) owns definition fields/classifications for create and edit, using a narrow ITaskDefinitionPatch. Assignment replacement and label writes are separate named steps; create does not repeat its initial assignment-offer writes. [changeTaskReporteeFromMembership](../src/tasks/services/shared/change-task-reportee-from-membership.ts) runs at the original completion point before final scheduling. Initial TASK_CREATED snapshots deliberately precede form metadata and final reportee selection.

ITaskAccess uses a [ITaskAccessSnapshot](../src/tasks/interfaces/task-access-snapshot.interface.ts) with camelCase UUID fields and JsonValue description. This is an internal contract; public snapshots and retry payloads keep their existing reviewed shapes. Scheduling mutations explicitly call requireManager(access) after target access, so no trailing boolean hides the permission requirement.

Submission preflight checks explicit-user selectors before replay, and membership-only selectors after a fresh miss. Final persistence discovers lock targets, locks identities in sorted order before the project, then revalidates explicit users and authorization before replay. Those post-lock checks are intentionally retained; preflight results are not cached across uploads.

## Start at the action

| Change                                 | Controller → service → implementation                                                                                                                                                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a root or branch task           | TaskCreationController (or the branch action on TaskStructureController) → [TaskCreationService.createTask](../src/tasks/services/tasks/task-creation.service.ts) → [persistTaskFormCreation](../src/tasks/services/tasks/persist-task-form-creation.ts). |
| Edit a complete task form              | TaskEditWizardController → [TaskUpdateService.editTask](../src/tasks/services/tasks/task-update.service.ts) → [editTaskSubmission](../src/tasks/services/tasks/edit-task-submission.ts).                                                                  |
| Read the form                          | TaskEditWizardController → [TaskFormService.getTaskForm](../src/tasks/services/tasks/task-form.service.ts) → readTaskForm.                                                                                                                                |
| Update a title, assignment or reportee | TasksController → [TasksService](../src/tasks/services/tasks/tasks.service.ts) → [applyTaskUpdate](../src/tasks/services/tasks/task-updates.ts) → the named writer in task-update-records.ts.                                                             |
| Execute or review checklist work       | ChecklistsController → ChecklistsService → [applyChecklistAction](../src/tasks/services/checklists/apply-checklist-action.ts) → the pure decision and submission/evidence writers.                                                                        |
| Change scheduling                      | SchedulingController/SchedulePlanningController → the corresponding injected service → named schedule-input/planning/calendar helpers. Calculation stays in rules/.                                                                                       |

TasksModule registers the services themselves. Services inject Database and, where needed, Storage; they call ordinary helper functions. There is no symbol registry, operation descriptor, manually constructed injectable writer or default dependency fallback to understand. Tests can replace Database/Storage using Nest's normal overrideProvider API. Plain helpers are not injectable classes.

## Business terms

- A task form submission creates or edits a task definition. A checklist submission records an execution attempt for review. They are different records and operations.
- A reportee owns the task's review decisions. The current owning reportee is required for reopening accepted executable work; broad administrative visibility does not replace that ownership.
- An accepted assignee can execute work, subject to current access checks. A pending offer is a request for consent and does not itself grant task access or membership.
- A manager can manage the task through its reportee hierarchy. Management, execution, review and broad read permission are separate capabilities.
- A branch links a checklist source to a child task. Progress counts that work once; accepted evidence remains immutable.
- Public UUID id identifies a user/task/membership. A membership UUID is not a user UUID. Numeric pkid is internal persistence identity and is never a public input or response identity.

## Ordinary operation lifecycle

An injected service owns the transaction boundary. Inside the active EntityManager, the operation acquires identities in sorted order before the project, checks current authorization before replay, returns a saved result when appropriate, checks the expected revision for a new mutation, writes the change, records history/delivery intent and saves the retry receipt. A fresh response may include current state; an old receipt is not permission to bypass current authorization.

Creation/editing have an extra storage boundary. They validate first, run a preflight transaction, stage uploads, then open the final transaction and repeat locking/authorization/replay checks before persistence and completion. A failed or losing replay compensates attempted upload keys, including a put that failed ambiguously. This sequence is intentionally visible in both services. Do not replace it with one long database transaction around network uploads.

The shared ITaskFormOperationContext is data only. It contains the retry scope, event type, selected actor fields and source references. It does not contain request/save callbacks. Ordinary and branch creation share the plain [saveNewTaskRecords](../src/tasks/services/tasks/save-new-task-records.ts) function. Named access/creation/branch interfaces describe cross-file results directly rather than importing another implementation's ReturnType.

## Create and edit validation

[readTaskCreationPayload/readTaskEditPayload](../src/tasks/controllers/shared/task-form-payload.ts) decode JSON/multipart and validate concrete DTO classes. Creation DTOs retain their defaults. Edit DTOs explicitly declare optional fields without creation initializers, so no recursive removal of initialized fields is necessary. Omitted means preserve, nullable fields can explicitly clear a value, and a supplied empty collection explicitly replaces that collection.

Create and edit use separate rule entry points sharing document/file/dependency rules. Edit validation consumes the real patch; it does not fabricate a title or checklist values or pass a second normalized task to persistence. Omitted dependency lag is defaulted to zero only for validation/persistence and does not change the request fingerprint. An isolated byte-count helper characterizes the former validation serialization so the existing size-limit boundary is preserved; its compatibility values never become requested writes.

## Example: change title persistence

1. Start at TasksController.updateTask and TasksService.updateTask. The service owns the locked transaction and current response read.
2. Follow applyTaskUpdate to updateTaskDetails in [task-update-records.ts](../src/tasks/services/tasks/task-update-records.ts). This writer needs manager, taskId and input only; authorization and revision ordering belong to the caller.
3. Change only the title write or its explicit DTO validation, as required. Do not change assignment, review or scheduling rules for this exercise.
4. Add a behavioral test for the desired title result and preserve the empty-patch/retry/revision regression in [tasks.integration.spec.ts](../test/tasks.integration.spec.ts).

For response fields, change the loader when necessary, then the pure mapper and the reviewed response contract. Run serializers:generate/check; do not hand-edit generated allowlists or expose an entity automatically. Historical controller names in generated metadata are compatibility identifiers, not instructions to rename public operation IDs.

## Test recipes and checks

- Pure rules: [checklist-edit-plan.spec.ts](../test/checklist-edit-plan.spec.ts), task-edit-validation.spec.ts and scheduling/transition fixtures illustrate direct inputs and expected outcomes without Nest or a database.
- DTO/HTTP input: [task-wizard-payload.spec.ts](../test/task-wizard-payload.spec.ts) checks omissions, explicit lists, nullable values and forbidden derived fields.
- Service injection and transaction safety: [task-services.integration.spec.ts](../test/task-services.integration.spec.ts) compiles actual injectable services, observes query managers across a real operation, injects a late transaction failure and verifies rollback, and checks lock ordering.
- Full behavior: task-submissions-http.integration.spec.ts exercises compiled create/edit/branch, consent, omissions, retries, concurrent writes and compensation on disposable testcontainers.
- Architecture/privacy: task-orm-boundary.spec.ts rejects raw task SQL and manual construction of task injectables; compiled serializer tests protect UUID-only output and explicit nested allowlists.

Use Node 24. Run typecheck, lint, build, unit/script tests, the complete disposable integration/API suite, API/serializer checks, frontend-reference staleness and changed-file formatting. Never substitute a configured existing application database for testcontainers. Keep core permission, revision, history and rollback assertions visible when sharing fixture setup.

## Focused data and decision helpers

Creation persistence takes [ITaskPersistenceInput](../src/tasks/interfaces/task-persistence-input.interface.ts): one vocabulary for dates and dependencies, with explicit checklist/dependency arrays. The legacy internal entry converts ILegacyTaskCreationInput once with normalizeTaskRecordInput. Keep the original request for its retry fingerprint; converting a request for persistence must not change retry identity. Legacy dependency IDs still mean FF, explicit edges still default to FS, and planned-date aliases retain their previous meaning. Form metadata is applied at its existing stage so creation history snapshots keep the same timing.

Checklist reads return [IChecklistSnapshot](../src/tasks/interfaces/checklist-snapshot.interface.ts) directly in camelCase. Mutation code calls lockChecklistEntry before readChecklistEntry, making the write lock visible. A branched source can have no executable stage or status; the types represent that absence instead of asserting a string. The existing undefined status value is retained for compatibility.

Dependency editing uses sameChecklistDependencies or sameTaskDependencies. These compare named endpoints, type and lag, treating omitted lag as zero and ignoring property/list order while preserving duplicate counts. An unchanged edge keeps its identity and revision.

Document editing starts with replaceStarterDocuments or replaceChecklistDeliverables. Inside, focused helpers load the selected target, remove unselected definitions, save a definition, then attach a requested file. Both entry points use the caller's EntityManager. Target selection, definition revisions and file attachment have distinct responsibilities without another injected service layer.

Board capability checks use [IChecklistWorkFacts](../src/tasks/interfaces/checklist-work-facts.interface.ts), containing boolean attempt facts rather than fabricated IDs. Capability previews and execution share evaluateChecklistWorkTransition and the XState rules. Execution retains the actual accepted-attempt identity when reopening work.

## Read names by role

All 51 task-owned interfaces use I-prefixed domain/role names and .interface.ts filenames. Examples are ITaskPersistenceInput, ITaskDefinitionPatch, ITaskAccessSnapshot, ITaskDetailsReadData, ITaskFormOperationContext and IScheduleCalculationResult. Direct imports and intentional re-exports use the same canonical names; no old interface aliases remain. Type aliases retain meaningful names without I: ChecklistStage, ChecklistActionCommand, TaskUpdateCommand, ScheduleTargetKind and TaskDocumentEditInput. Existing runtime DTO/entity/controller/service/serializer names remain unchanged. TaskSubmissionInput is retained because it appears in exported API schemas.

Service boundaries distinguish createTaskDto/editTaskDto, uploadFiles, uploadMetadata, stagedFiles, attemptedStorageKeys, retryPayload, formOperationContext, persistenceChanges and creationResult/updateResult. UUID arrays say assigneeUserIds, resolved reportee UUIDs say reporteeUserId, and loaded objects say taskEntity or reporteeUserEntity when representations meet. Maps such as checklistIdByLocalId and checklistEntityById reveal their keys and values. Injected controller dependencies use taskUpdateService/taskFormService and their corresponding concrete service names, rather than generic service/forms properties.

The internal form operation context's taskSelections field contains assignment/reportee inputs rather than a complete task entity. The task-details read bundle distinguishes taskEntity, taskAccess, projectProgress, visibleTaskEntities, checklistEntities, checklistAttemptRows, projectMembershipRows and assignmentEntities. The HTTP mapper still emits the same reviewed public properties. Numeric pkid stays private; public identity locals remain UUID-based.

Persistence names distinguish insertTaskEntity (one task entity), saveNewTaskRecords (initial task/offer/checklist/dependency records), and persistTaskFormCreation (form orchestration). buildTaskFormRetryPayload and buildLegacyTaskRetryPayload construct the existing retry payloads; the names do not imply they are already hashes. Schedule persistence uses IScheduleCalculationResult for the whole calculation and a local ScheduleResultEntity import alias for each stored result, without renaming the actual entity class.

Short names remain appropriate in a short algorithm or single-purpose scope. Avoid prefixes on variable names themselves and avoid adding a duplicate interface solely to mirror a DTO/entity.

## Start HTTP test fixtures explicitly

Use [startHttpTestApplication](../test/support/start-http-test-application.ts) rather than app.init() for fixtures that send Supertest requests. It starts one owned IPv4 loopback listener on a kernel-selected port, matching Supertest's client address; application.close() owns teardown. This avoids the environment's intermittent empty HTML 404s from implicit IPv6 wildcard listener allocation. The deterministic listener test covers request ownership, concurrency, stable address, legitimate unknown-route 404s and closure. This test setup does not change application routes, authorization or production host configuration.
