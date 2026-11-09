# Task code organization

`src/tasks/services/tasks.service.ts` remains the top-level entry point for existing-task reads and updates. Related implementations live in responsibility groups under the same tasks module; these folders do not introduce separate controllers, DTOs, modules or public creation flows.

| Folder        | Responsibility                                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `creation/`   | Complete wizard submission, task record persistence, starter/deliverable documents, upload limits and compensation coordination. `createSubmissionTask` remains the task/branch creation coordinator. |
| `scheduling/` | Scheduling inputs, dependency changes, project calculations, calendar/planning changes and restoration of overrides.                                                                                  |
| `checklists/` | Checklist updates, review notes and the checklist service facade.                                                                                                                                     |
| `structure/`  | Task hierarchy changes, checklist branching and reopening work.                                                                                                                                       |
| `updates/`    | Atomic wizard edits and related-list reconciliation, existing-task edits, assignments, reportee changes and identity/project locking.                                                                 |
| `comments/`   | Task comment service and comment persistence operations.                                                                                                                                              |
| `views/`      | Project task views, search, dependency graph and activity queries exposed through the view service.                                                                                                   |

`TasksModule` continues to register the existing service providers, and controllers continue to use those providers directly. Shared scheduling/locking/branch helpers use explicit imports between the groups; there are no new forwarding files or barrels. Queries, rules, entities, DTOs, workflows and serializers retain their existing task-owned folders.

Public routes, validated input classes, response allowlists, transaction managers, saved-request fingerprints, authorization checks, lock order and database mappings are unchanged by this organization.

## Controllers, DTOs, queries and serializers

These layers use the same responsibility names where applicable: `creation`, `tasks`, `updates`, `scheduling`, `checklists`, `structure`, `comments` and `views`. DTOs and queries reused across responsibilities live in feature-local `shared` folders. Shared user/audit serializers also live under `serializers/shared`. Nested fields of the task response stay with the `tasks` response group, even when those fields describe checklist items; standalone checklist action/history responses belong to `checklists`.

The generated serializer `index.ts` and `response-schema-registry.ts` remain at the serializer root as stable integration points. `scripts/task-serializer-path.mjs` defines generated ownership groups, and the serializer generator calculates relative imports from each actual destination. Running serializers:generate/check preserves this organization. All groups remain part of the single TasksModule.

## Dependency and helper boundaries

Service facades use fifteen explicit custom capability providers, with fifteen helpers for shared transactions, replay guards, validation and response mapping. See [task providers and helpers](task-providers-and-helpers.md) for the registration list, responsibilities and verification boundaries.

The shared create/edit form contract is documented in [task-wizard-contract.md](task-wizard-contract.md). `TaskSubmissionService` exposes creation and wizard editing through the existing TASK_SUBMISSIONS provider. Both reuse upload compensation and transaction coordination; updates/ owns reconciliation of existing checklist/document identities.
