# Existing-module remediation plan

6 December 2026 · Plan and implementation status · No deployment or QA data changes

Status: refresh/recovery, pagination, performance and existing-flow clarity batches
are implemented and tested. See [refresh verification](refresh-pagination-verification.md)
and [performance/clarity verification](performance-clarity-verification.md). The
model-compatibility decisions below remain proposed and require explicit scope.

## Evidence and scope

Primary evidence: [frontend workflow report](../../archkalinga-frontend-v1.4/docs/qa/process-mapping-2026-12-06.md).
Backend verification is recorded in [progress.md](progress.md). The retained local
fixture and its archived source baseline remain available for browser retesting.

The expanded QA run completed 76 tasks and 482 checklist items, comprising 477
unchanged source definitions and five explicitly approved synthetic verification
items. This proves supported workflow execution. It does not prove that the
application faithfully represents every source activity, dependency or duration.

Work stays in existing users, tasks/checklists/scheduling, change-request and
document modules and their supporting project/notification code. Frontend work is
a coordinated handoff to its existing chat; this backend repository must not edit
the frontend. No imports, templates, reporting system, new business module or
production operations are included.

## What is already fixed

Do not rebuild these fixes or count them as outstanding failures:

- Gantt checklist ordering, collapse across pages, viewport sizing and synchronized
  scrolling; existing navigation/section shortcuts.
- Live refresh coalescing and immediate protected-view invalidation.
- Notification authorization work repeated for each inbox event; decisions now
  reuse current visibility only within one locked read transaction.
- Canonical reportee handoff rollback; successful access-losing handoffs now return
  a receipt with `current: null`, and the client exits without private details.
- Dependency form save/reset race, friendly form errors and accurate Retry-After.

These changes are locally verified and uncommitted. Before calling them release
ready, review the final diffs together and rerun the checks relevant to any further
changes. Do not merge, push or deploy as part of this plan.

## Delivery order

| Order | Work | Existing module | Exit condition |
| --- | --- | --- | --- |
| 1 | Reproduce and close remaining rapid-action refresh races | Tasks UI, collaboration, notifications | No lost drafts, missed actions, duplicate submissions or false completion under deterministic delayed/event-burst tests |
| 2 | Make paged views consistent and honest | Tasks views, scheduling, Gantt/Mindmap UI | Stable run/page identity, correct partial/full states, collapse/search/navigation verified across all pages |
| 3 | Measure remaining read cost and shorten lock occupancy | Notifications, task queries, session reads | Query growth follows distinct authorization scopes; controlled latency evidence and permission/concurrency regressions pass |
| 4 | Resolve empty-work and duration ambiguity in current flows | Tasks/checklists, task forms, scheduling | Empty work cannot look executable/completed; stored duration and derived dates are clearly distinguished |
| 5 | Decide and implement necessary source-model compatibility | Tasks/checklists/scheduling only | Approved semantics and migration design before implementation; independent graph/calendar tests prove each supported case |
| 6 | Run complete acceptance on isolated data | All existing modules involved | Source fidelity and workflow completion reported separately; no hidden QA additions or unsupported claims |

### 1. Remaining refresh and mutation races

The report says rapid repeated actions were still interrupted by refreshes. Final
database reconciliation caught missed submissions/reviews after filtered views
temporarily appeared empty. Treat this as an unresolved reliability risk, not
proof of another specific backend defect.

1. Capture a deterministic reproduction using existing task filters and multiple
   authenticated accounts. Inject delayed save responses, out-of-order page reads,
   live-event bursts, route changes and a reportee handoff during an open form.
2. Trace mutation completion, cache invalidation, route state and refresh ownership.
   Identify whether the action committed before changing recovery behavior.
3. Keep stable drafts and idempotency keys for uncertain writes. A genuinely new
   action gets a new key and fresh revision. A stale response must not finish a
   newer form session or overwrite a later view.
4. Distinguish loading, failed loading and a confirmed empty filtered result. Do
   not infer completion from a disappearing card or zero rows during refresh.
5. Preserve immediate removal of protected data on access/session invalidation.
   Coalescing must never defer privacy clearing or let an outgoing reviewer act.

Acceptance covers submit, request changes, resubmit, accept, reopen, assignment
consent and reportee transfer, including a lost response after a committed save.
Assert exactly one committed action/history entry and correct current capabilities.
Use browser tests plus compiled HTTP/PostgreSQL tests when the failure spans both.

### 2. Paged Gantt, board and Mindmap consistency

Search currently covers loaded scheduled work only. A 100-row first page must not
appear to represent the entire 558-row schedule. The report does not establish a
server-wide search feature, so do not silently promise one.

- Use existing pagination to complete the bounded graph when complete search is
  requested, or retain explicit loaded-only wording until loading finishes.
- Pin subsequent Gantt pages to the first page's existing `runId`. If current run
  changes during loading, restart deliberately; never merge dates/dependencies
  from different runs. Check stable UUID ordering and deduplicate identities.
- Preserve expand/collapse defaults and individual exceptions across later pages,
  filters and refreshes. Search must reveal ancestors and navigate by public UUID.
- Do not present a date envelope derived from one page as a complete-project finish.
  Respect authorization when showing summary dates or filtered graph counts.
- Retest vertical scrolling from either panel, date-header retention, horizontal
  scrolling, narrow layouts and collapsed-ancestor navigation at full fixture size.
- Characterize Mindmap drag/reset/reload persistence separately: the report did not
  certify node-drag persistence. Fix it only against the existing persistence
  contract; do not add layout storage as an unrequested feature.

Backend touchpoints: `read-gantt.ts`, `load-gantt-rows.ts`, `read-task-views.ts`,
`read-checklist-board.ts` and view DTOs. Prefer existing contracts; add a response
field only if the correctness issue cannot be resolved with their current metadata.

### 3. Read performance without weakening authorization

Notification reads improved from clustered 10–16 second samples to about 1.3
seconds. Those were uncontrolled observations, not a service-level guarantee.

Measure the same inbox, role, route and concurrent workload before and after any
optimization. Separate browser queue time, server work, SQL duration and identity
lock wait. Keep credentials, tokens, bodies and private notification content out
of timing output. Use temporary local instrumentation and remove it after diagnosis.

Inspect repeated project/progress/advisory reads per board page, unnecessary full
graph reloads and remaining resource-specific notification checks. Use bounded
batch queries or read-transaction-local reuse where current authorization permits.
Do not introduce a cross-request permission cache, remove identity locks or change
production auth budgets to hide latency. Cover session revocation, membership/role
changes, cancelled offers, expired invitations, recipient isolation and concurrent
worker/recovery delivery. Record query counts and comparable p50/p95 measurements;
agree a latency budget from that controlled baseline before claiming it met.

### 4. Empty tasks and scheduling clarity

Five source tasks had no executable checklist work. Existing progress deliberately
leaves an empty task at TODO/0%; there is no independent task submission/review.
The five approved QA additions demonstrate the current workflow, not a general
solution for real empty tasks.

Near-term fixes stay within current behavior:

- Clearly explain the missing executable work and route to the existing Add
  checklist action where authorized. Do not auto-create work or mark empty tasks
  done. Preserve legitimate empty drafts.
- Keep assignment consent distinct from executable work and reportee authority.
  An accepted offer on an empty task must not imply completion is possible.
- Show the distinction between stored task duration and the calculated envelope
  of checklist/child work. An unchanged finish after editing a summary duration
  must be understandable in the existing form and schedule inspector.
- Keep source-only evidence separate from extra verification work. New real work
  requires a deliberate definition; do not reuse the synthetic QA definitions.

Test how adding/removing the last executable descendant changes dates, dependencies,
progress and linked change-request completion. Preserve accepted attempts and
document evidence; no cleanup may delete historical work to simplify a rollup.

## Source compatibility decisions before model changes

The remaining source mismatches are not all bugs. Each row below changes an
existing contract and needs a reviewed decision before coding. They can stay in
the tasks module; that does not make them schema-free or behavior-preserving.

| Issue | Proposed direction | Required acceptance |
| --- | --- | --- |
| Activity durations versus checklist envelopes | First independently calculate the source schedule using its activity durations, dependency types/lags, calendar and active scope. Decide whether execution checklists should drive dates or sit under an independently scheduled task. Retain current behavior until that decision. | No parent/leaf double counting; changing a leaf or activity has the documented effect; old schedule snapshots remain unchanged. |
| 11 zero-day gates and one milestone | Define explicit instantaneous scheduling semantics using existing task/scheduling concepts; distinguish approval workflow from elapsed duration. Do not merely change every `Min(1)` to `Min(0)`. | Zero start/finish boundaries, working-day normalization, FS/SS/FF/SF lags, float/criticality, overrides, retries and historical reads are tested. |
| Zero-day ongoing change task | Decide whether this is a continuous responsibility rather than an instantaneous event. A zero duration alone must not silently define its completion behavior. | Agreed start/end/completion semantics; no fake one-day conversion or unbounded activity in the graph. |
| 33 unsupported dependency edges | Thirty-one touch gates/milestone; two are task→checklist. After event semantics are agreed, extend existing dependency persistence/DTOs with explicit endpoint kinds and constrained named relations. The pure graph already resolves generic item UUIDs; persistence currently requires homogeneous endpoints. | All 139 source endpoint/type/lag relationships represented once, including conditional references; same-project constraints, cycle rejection, privacy and rollback preserved. |
| Three child tasks from one checklist | Review replacing the singular branch-link assumption with an explicitly modeled multi-child relation inside existing task/checklist tables. Do not copy the source checklist or flatten the hierarchy and claim equivalence. | Source link and child ownership are unambiguous; branch progress counts each child once; nested schedules, accepted history and read-only source behavior remain correct. |

Any approved relational change must preserve exactly 41 application tables, use
named TypeORM relations and public UUID boundaries, and retain original SQL assets
1–9 unchanged. Design a new reversible migration and verify populated upgrades and
rollback only in fresh disposable containers. Never run it against the retained
manual fixture or an existing application database as part of this work. Version
changed schedule algorithms and retain prior saved runs/snapshot payloads.

The source's cached 126 days is a hypothesis to verify, not an acceptance value to
force by adjusting default checklist durations. The 28 October source-only and
22 October expanded QA finishes demonstrate different current graph inputs. Exact
parity is an exit criterion only after source formulas/calendar, full graph and
approved duration semantics have independently reconciled.

Stage/workstream grouping and process-level optional scope toggles remain separate
product decisions. Preserve their descriptive context and current active source
choices for now. Do not add grouping fields, a scope engine, imports or templates
under a bug-fix label. Discovery opt-in and recipient assignment consent are
intentional privacy behavior and must remain unchanged.

## Verification and completion

Ship this work in small reviewable batches in the order above. Update selected
requirements, implementation plan, public contract and progress only when their
behavior changes deliberately. Keep frontend/backend protocol changes synchronized.

For each implementation batch, run relevant behavioral tests first, then typecheck,
lint, build, serializer generate/check, API checks, unit/compiled HTTP privacy and
the required disposable PostgreSQL integration/concurrency suite. Test migrations
only when a reviewed model change actually requires them. Do not use real email/S3
tests, production data or the retained QA database as regression-test storage.

Final browser acceptance must cover all nine accounts, current assignee/reportee
capabilities, a changes-requested correction, outgoing handoff access loss, retry
recovery, full pagination/search and large-view navigation. Reconcile definitions,
assignment consent, immutable attempts, progress and schedule independently of UI
clicks. Report source fidelity, synthetic workflow completion, measured performance
and genuinely unverified behavior separately.

Completed first implementation batch: **rapid-action refresh/recovery hardening
and paged-view consistency**. Remaining work starts with controlled performance
measurement and empty-work/schedule clarity. Schedule-model changes follow the
explicit decisions above; no later batch was implemented by this work.
