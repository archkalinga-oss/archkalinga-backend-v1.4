# Task module logical consistency review

3 November 2026 · reviewed commit `5d3c4b1` · review only

Four confirmed P2 inconsistencies remain in the current task module. They affect deleted-source branching, optimistic concurrency during placement, dependency permission symmetry and board sorting. The previous five readiness fixes are present; these are different cases. No production code or frontend behavior was changed during this review.

## 1. Deleted checklist work can still be branched

**P2 — `src/tasks/services/tasks/branch-checklist-entry.ts:39–49`.** The branch query loads a checklist item by UUID/project without filtering `deletedAt`, and the subsequent state guards do not reject deleted items. `Checklist.deletedAt` is an ordinary nullable column, so TypeORM does not automatically exclude it. Both standalone branching and wizard `branchFrom` share this implementation. In contrast, checklist edits, workflow commands and scheduling target access reject deleted items.

Compiled HTTP reproduction, repeated for each branch path:

1. Create a task assigning the actor and one TODO checklist item.
2. PATCH the item with `{ expectedRevision: 1, deleted: true }`; response is 200.
3. Branch that deleted item using its post-delete revision and one child checklist item.
4. Both standalone and wizard requests return **201**. The source row remains deleted and now links to a newly created child task.

This creates active child work from a source that has disappeared from task detail/board/progress. The usual branch marker is absent from active projections. Reject deleted sources before branching, with a consistent unavailable-resource response and no child/history/result/delivery writes. Cover both routes and unchanged valid branch retries.

## 2. Placement changes sibling ranks without advancing their revisions

**P2 — `src/tasks/services/checklists/apply-checklist-action.ts:234–240`.** `resolveRank` rewrites sibling ranks using `update checklists set rank=...` without changing sibling `revision` or `updated_at`. Only the explicitly moved entry gets its revision advanced later. However, checklist definition PATCH accepts rank changes guarded by the item's revision.

Compiled HTTP reproduction:

1. Create sibling items A (rank 0, revision 1) and B (rank 1, revision 1).
2. PLACE B before A. A now has rank 1 but still revision 1.
3. PATCH A with cached `{ expectedRevision: 1, rank: 0 }`.
4. The stale edit returns **200**, rather than detecting the intervening rank change. A and B can now both have rank 0, so UUID tie-breaking replaces the explicitly chosen order.

Project locking serializes transactions but does not solve this logical lost-update problem: the stale client revision remains valid after the first transaction commits. Advance revisions/timestamps for siblings whose rank changes, or give ordering its own explicit concurrency model. Test competing placements and stale rank edits, including unchanged siblings and rollback.

## 3. Dependency creation and deletion require different authority

**P2 — `src/tasks/services/scheduling/schedule-inputs.ts:115–129` versus `:193`.** Creation requires manager access to the successor and read access to the predecessor. Deletion additionally requires project-wide `scheduling.manage` and `tasks.read_all` through `requireScheduleAdmin`, before checking successor management. This extra condition does not exist on creation, including wizard predecessor creation.

Compiled HTTP reproduction: an active project member with only `tasks.create` creates two root tasks and owns their reportee authority. With the current project input revision, POST a task dependency: **201**. DELETE the same dependency with the next correct revision: **403 / SCHEDULE_ADMIN_REQUIRED**. The actor retains management of both tasks throughout.

An actor can constrain work they own but cannot undo that constraint without an administrator. Decide the intended policy explicitly: apply the same project-level permission to both operations, or permit removal through the same successor-management scope used for creation. Preserve current authorization checks on retries and coverage for users who can read but cannot manage the successor. This is a policy inconsistency, not evidence of an arbitrary cross-task authorization bypass.

## 4. Board accepts sorting options and discards their effect

**P2 — `src/tasks/queries/views/read-checklist-board.ts:28–46`.** The shared view DTO advertises `sortBy` and `sortOrder`. `filterVisibleTasks` sorts tasks accordingly, but the board converts them to an ID set and independently queries checklist entries using a fixed `rank ASC, id ASC` order. The task order is discarded, and no requested card ordering is applied before pagination.

Compiled HTTP reproduction: create one task with cards “Zulu” (rank 0) and “Alpha” (rank 1). Request the board with `sortBy=title&sortOrder=asc`, then `sortOrder=desc`. Both return **Zulu, Alpha**. This also means the requested order cannot govern page boundaries.

Either implement the advertised board ordering before slicing, with a stable tie-breaker, or deliberately narrow its DTO/OpenAPI contract to the supported board ordering. Clarify whether sort keys refer to card fields or parent task fields; the current implementation honors neither. Test asc/desc ordering and multi-page results.

## Documentation observation

`docs/frontend-api-contract.md:189` and its acceptance checklist mention scheduling preview operations, but there is no preview operation in the current task controllers or 120-operation OpenAPI inventory. Remove that guidance or deliberately specify a future feature separately; frontend developers should not infer a currently available preview API. Do not add an endpoint merely to match the prose.

Schedule item overrides/restores correctly use target task/checklist revision; dependency/calendar/recalculation use project schedule input revision. The current guide distinguishes these correctly. A control probe confirmed that an override with project input revision returns 409 while the target item revision succeeds (200); this is **not** an additional defect.

## Review dimensions

| Dimension       | Assessment                                                                                                                                                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Correctness     | Four concrete inconsistencies confirmed; resolve or deliberately define the dependency/sorting policies before relying on those frontend flows.                                                                                                    |
| Security        | Current project membership and task visibility are rechecked in the reviewed paths. The dependency authority asymmetry needs a policy decision; no new arbitrary task access bypass was established. This was not an exhaustive adversarial audit. |
| Performance     | Graph bounds and paginated public projections remain present. Board filtering loads matching entries before pagination and uses repeated scans; representative-load performance was not benchmarked in this review.                                |
| Maintainability | Grouped services, shared pure workflow rules and transaction-scoped providers make the paths traceable. Cross-record rank writes and permission choices need explicit invariants and behavioral tests.                                             |

Positive evidence: the prior dependency DELETE SQL fix, integer scheduling rules, shared nonempty branch requirement and active-only status filter are still present. Branch progress avoids counting the marker and child twice. Accepted submissions/evidence use guarded immutable history, and task writes use caller transactions for domain/history/result/delivery effects. Existing tests exercise permissions, rollback, retry and PostgreSQL concurrency; they do not establish coverage of every newly discovered edge case.

## Verification

Five temporary observational compiled HTTP tests passed on a fresh testcontainers PostgreSQL database in **5.01 seconds**: four reproduced the inconsistent outcomes above, and one verified the intentional override-revision distinction. Both deleted-source branch transports were checked within the branch probe. Storage was mocked; no real S3/email calls occurred. These passes confirm defects; they are not acceptance tests for the desired behavior. The temporary probe was removed to avoid keeping tests that endorse these outcomes. Reproduction steps and a safe evidence summary are retained here and in [task-logic-review-evidence.json](task-logic-review-evidence.json).

Full baseline verification results are recorded in [progress.md](progress.md) after execution. No existing application database, migration, frontend, provider configuration or deployment was changed. Findings are scoped to the reviewed code and observed cases; absence of another finding is not proof of global consistency.
