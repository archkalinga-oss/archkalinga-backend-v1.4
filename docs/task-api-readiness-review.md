# Task API readiness review — 1 November 2026

**Resolution: all five confirmed findings below are fixed.** The original audit and failure evidence are retained as historical observations. The durable `test/task-api-readiness.integration.spec.ts` now verifies the corrected behavior through the compiled HTTP application on disposable PostgreSQL, with mocked storage.

Dependency deletion uses the actual dependency projection and is covered for both kinds, replay and late-failure rollback. Route-scoped JSON parsers accept wizard payloads up to the configured submission limit (2 MiB by default), preserve the existing change-request base64 upload allowance, and retain 100 KiB for ordinary JSON endpoints. Both branching paths require child checklist work through a shared rule. Status filters ignore deleted checklist rows. DTOs, domain rules and Swagger now require integer durations and lags; negative integer lags remain valid.

The regression suite covers transport parity, oversized JSON rejection, branch rejection without side effects and valid branch replay, list/tree/board filter consistency, and fractional scheduling rejection before file staging. This resolves the scoped audit findings; it does not establish that every possible frontend workflow is defect-free.

This review traced the 38 task-module operations across controllers, DTOs, service/provider boundaries, queries, workflow rules and response mapping. Five additional compiled HTTP probes ran against a new testcontainers PostgreSQL database, with no real storage/email calls. These probes deliberately checked the observed defective outcomes; their success means the findings were reproduced, not that the affected features passed acceptance. The temporary probe suite was removed after capturing the safe summary in task-api-readiness-evidence.json. Production behavior was not changed during the original audit; the resolution above describes the subsequent fixes.

## Original findings, in priority order (resolved)

### P1 — Task and checklist dependency deletion returns 500

`services/scheduling/schedule-inputs.ts:214` selects `earliest_start_date`, `manual_start_date` and `manual_finish_date` from dependency UUID projections. These fields belong to tasks/checklists, not task/checklist dependency rows. Both DELETE kinds fail before the edge can be removed.

Reproduction: create two scheduled tasks with a dependency, fetch the graph and current project schedule input revision, then DELETE `/projects/:projectId/schedule/dependencies/task/:edgeId` with a fresh idempotency key and the correct revision. Repeat with a local checklist dependency. Both return **500 / REQUEST_FAILED**.

Fix: remove the unrelated date projections and select the actual dependency fields needed for successor authorization and the reviewed audit snapshot. Add success, retry and rollback tests for both kinds. This is a blocker for the frontend dependency editor; there is no supported API workaround to remove an edge.

### P2 — JSON wizard transport rejects payloads that multipart accepts

`src/main.ts:23` uses Nest's default Express body parser without an explicit JSON limit. The installed body-parser default is **102,400 bytes**. The wizard's own JSON validation limit is **2 MiB** in `services/creation/task-submission-limits.ts`.

Reproduction: submit a valid **108,798-byte** wizard request containing 12 checklist descriptions of 9,000 characters. JSON returns **413**; the exact payload as the multipart `payload` field returns **201**. DTO and workflow acceptance therefore depend on transport despite both being advertised for the same request.

Fix: align explicit parser limits with each endpoint's advertised limits and retain the wizard's domain limit. Consider other existing JSON upload endpoints before choosing a single global maximum. Test just-under/over limits and JSON/multipart parity.

### P2 — Two branch endpoints enforce different invariants

`rules/validate-task-submission.ts:34` requires at least one checklist item for a wizard `branchFrom`. `dtos/structure/task-structure.dto.ts:74` defaults the standalone branch checklist to an empty array, and `services/structure/branch-checklist-entry.ts:133` simply creates zero rows when that array is empty.

Reproduction: for the same active source item and authorized current assignee, wizard branching without child checklist work returns **400**; POST `/projects/:projectId/checklist/:id/branch` with no checklist returns **201** and links an empty child task. The source item then becomes a non-executable branch marker.

Fix: choose one branch policy and apply it through the canonical creation coordinator/shared validation. Retire or align the standalone shortcut before the frontend implements a separate branch form. This is the confirmed functional overlap; shared query helpers and batch reopening are not equivalent duplicate bugs.

### P2 — Status filtering counts deleted checklist items

`queries/views/filter-task-views.ts:63` finds status-owning tasks without filtering `Checklist.deletedAt`. Board queries correctly exclude deleted items.

Reproduction: create a task with one TODO checklist item, delete that item, then filter by its former status and a unique title. The task list returns **one matching task**, while the board returns **zero matching items**. Tree callers share this filter and were also affected. The separate search endpoint does not accept statusId.

Fix: exclude deleted checklist items when building status owners, retaining the existing branch-marker exclusion. Test status filters after soft deletion and with mixed active/deleted items.

### P2 — Wizard DTO/Swagger numeric acceptance disagrees with the scheduler

`dtos/shared/task-schedule.dto.ts:12` accepts a positive fractional `durationDays`. Both dependency DTOs in `dtos/creation/task-submission.dto.ts` use `IsNumber` for `lagDays`. However, `rules/graph.ts:17` and `:85` require integer durations and lags; schedule edit DTOs already use integer validation.

Reproduction: `durationDays: 0.5` and `lagDays: 0.5` both pass actual wizard DTO validation but fail HTTP creation with **400 / INVALID_DURATION** and **400 / INVALID_DEPENDENCY** respectively. Creation of fractional work does not succeed; the contradiction is validation/documentation versus execution, not an accepted fractional state.

Fix: align wizard validation and generated Swagger with the current integer scheduling model. Supporting fractional days would require a separately reviewed scheduling change. Validate the contract before upload staging so known-invalid numeric inputs do not reach later work.

## Frontend contract points that are intentional

- Creation uses `/task-submissions`; the former simple `/tasks` POST is retired. The result is `{receipt, current, replayed}`.
- Mutation response envelopes vary by operation. Do not treat every successful write as a full task response. Use the reviewed operation schema and refetch where the operation only returns a receipt or ID.
- `expectedRevision` refers to different records: task edits use task revision; checklist commands/definition changes/review notes use checklist revision; comment edits use comment revision; dependency/calendar/recalculation use project `scheduleInputRevision`; project planning uses project `revision`. The project detail response exposes both project counters. A calendar revision is a separate value.
- Idempotency keys are per-DTO, not a universal extra field. Some optimistic edits have no idempotency key and will return a stale-revision error on a repeated old edit. A generic frontend helper must not add unknown fields to those DTOs.
- Board placement should use the checklist command contract. Definition edits and placement have different permissions and state restrictions.
- Capability flags are advisory UI affordances. Membership, assignment and current reportee permissions are rechecked by the write path. Handle stale-revision/authentication/permission errors by refetching current state.
- Task list, task detail, tree and board are different projections. Keep separate typed adapters; do not replace a detailed cached task with a thin list row.

## Review dimensions and positive evidence

| Dimension       | Assessment                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security        | No new confirmed authorization bypass in the reviewed paths. Current membership/visibility/reportee checks and default-excluded UUID responses are established protections. This is not a complete adversarial audit of every role/endpoint combination. |
| Performance     | Not load-benchmarked. Project graphs have explicit bounds, but full-tree reads and repeated ancestor scans warrant later representative-load measurement.                                                                                                |
| Correctness     | Not ready for sign-off: one high-priority and four medium-priority findings were reproduced.                                                                                                                                                             |
| Maintainability | The grouped layers, typed custom providers and transaction-scoped helpers make responsibilities traceable. Branch and numeric validation policies still diverge across entry points.                                                                     |

Existing tests provide positive evidence for atomic task/history/result/delivery writes, retries and changed-request conflicts, accepted evidence immutability, current reportee review/reopening, branch counting, permission failures, actual compiled HTTP privacy and Swagger wiring. A green general suite does not cover the five edge cases above.

## Acceptance needed before sign-off

Fix the five findings, add regressions that assert the desired successful/consistent behavior rather than the observed defect, regenerate/check request schemas if DTOs change, then run the full static/unit/PostgreSQL/API/privacy suites. No table migration, frontend code change, provider credential setup or real bucket/email test is necessary for these fixes.
