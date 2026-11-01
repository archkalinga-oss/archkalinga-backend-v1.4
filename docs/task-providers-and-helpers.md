# Task service providers and helpers

The service facades describe the action and its transaction boundary. Fifteen custom Nest value providers bind replaceable transaction-scoped capabilities to explicit symbols. Each has one named interface in `tasks/interfaces/providers`; `tasks/providers/task-providers.ts` is the reviewed registration list used by `TasksModule`. There are no default dependency fallbacks, new feature modules or public creation entry points.

| Provider token          | Responsibility                                                    |
| ----------------------- | ----------------------------------------------------------------- |
| `TASK_READS`            | Task details and paginated lists                                  |
| `TASK_MEMBER_LOCKS`     | Membership resolution and ordered identity/project locks          |
| `TASK_UPDATES`          | Existing-task edits, assignment, reportee and checklist additions |
| `TASK_SUBMISSIONS`      | The existing complete wizard submission workflow                  |
| `TASK_STRUCTURE`        | Move, delete-empty, inherit-reportee and classification actions   |
| `TASK_REOPENING`        | Reopen accepted executable work under existing rules              |
| `CHECKLIST_BRANCHING`   | Branch checklist work into a child task                           |
| `CHECKLIST_UPDATES`     | Checklist item updates                                            |
| `CHECKLIST_REVIEWS`     | Review-note persistence                                           |
| `CHECKLIST_ACTIONS`     | Checklist workflow transitions                                    |
| `TASK_COMMENTS`         | Comment creation, edits and listing                               |
| `TASK_VIEWS`            | Tree/board, search, dependency and activity reads                 |
| `SCHEDULE_INPUTS`       | Scheduling inputs and dependency writes                           |
| `SCHEDULE_CALCULATIONS` | Explicit schedule recalculation                                   |
| `SCHEDULE_PLANNING`     | Planning/calendar changes, restoration and calendar/Gantt reads   |

The value objects bind existing implementations rather than adding forwarding classes. Database operations continue to receive the caller's `EntityManager`. The submission capability retains its existing upload/transaction orchestration. Providers can be overridden in Nest tests without changing public controllers or replacing production wiring globally. They are facade dependency seams; domain functions remain directly callable transaction-scoped operations, and internal calls are not silently rerouted through a global service locator.

## Fifteen helpers

| Helper                        | Purpose                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------- |
| `withLockedProject`           | Share project-locked read transactions                                        |
| `lockActorAndProject`         | Acquire the existing single-actor identity lock before the project lock       |
| `withTaskActorTransaction`    | Share the existing comment/view row-lock transaction protocol                 |
| `orderedIdentityIds`          | Deduplicate/sort people before multi-identity locking                         |
| `taskUpdateMemberships`       | Select the affected memberships for update locking                            |
| `taskUpdateNames`             | Keep saved-request and activity names in one explicit vocabulary              |
| `readSavedRequestId`          | Reuse the saved-result ID guard with existing caller-specific errors          |
| `taskRecordDependencies`      | Normalize explicit/legacy record dependency inputs once                       |
| `validateTaskDependencies`    | Validate predecessor uniqueness and visibility                                |
| `validateTaskClassifications` | Share scoped active classification checks while retaining each action's error |
| `validateTaskInputAliases`    | Reject ambiguous internal record inputs                                       |
| `validateTaskManualSchedule`  | Validate manual date/intent/reason combinations                               |
| `recordTaskScheduleOverride`  | Record the reviewed override audit snapshot                                   |
| `readProjectScheduleRevision` | Reuse the current revision lookup                                             |
| `scheduleResultResponse`      | Map schedule field names and restrict private dependency explanations         |

Helpers live under `tasks/helpers` in creation, transactions, updates, scheduling and shared groups. The task writer orchestration is reduced from 242 to 121 lines. Comments and views no longer repeat their transaction wrapper. Existing authorization before replay, sorted identity locking, immutable request fingerprints, activity names, response snapshots and error codes are preserved. The two existing lock protocols remain distinct; this refactor does not introduce an unreviewed concurrency change.

`task-helpers.spec.ts` covers replay guards, identity order, dependency aliases, manual schedule validation, restricted explanations and update vocabulary. `task-providers.integration.spec.ts` verifies fifteen registrations, real provider overrides with one active transaction manager, and atomic rollback of task/history/result/delivery writes after a late injected failure. Full compiled API and workflow tests exercise the production Nest wiring.
