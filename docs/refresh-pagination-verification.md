# Refresh/recovery and pagination verification

6 December 2026 · Existing features only · No deployment

## Scope

The user authorized the first two batches in
[the remediation plan](process-workflow-remediation-plan.md). Frontend changes are
owned by the existing **Test Excel workflow end to end** chat. Backend work checks
the existing pagination/authorization contracts rather than adding a new API or
changing schedule semantics.

The completed QA project is preserved. Before work, read-only hashes covered its
76 tasks, 482 checklists, 85 accepted assignment records, 492 submission attempts,
93 task dependencies, 13 checklist dependencies, nine project memberships and
project state. Credentials and provider settings were not included or accessed.

## Backend verified behavior

- Gantt already accepts explicit `runId`, `offset` and `limit`. The first response's
  effective run ID can pin every subsequent page to the same calculation.
- New regression publishes a new calculation between page requests, then verifies
  pinned pages retain original dates/identities/dependencies, have no duplicates,
  terminate at the correct offset and reject an unknown run UUID.
- Every page rechecks current project access and accepted assignment visibility.
  Pending consent does not expose task rows; cancellation removes rows/edges from
  later pinned pages, and membership revocation rejects the read.
- A 151-card filtered board returns two nonoverlapping pages with exact totals and
  pagination metadata. After a normal disposable SUBMIT/ACCEPT sequence, a fresh
  filtered load has 150 TODO cards and the DONE filter has exactly one. An exhausted
  offset returns zero items while retaining the nonzero filtered total.
- Run pinning freezes calculation data, not current display titles/ranks. Existing
  live invalidation remains necessary for definition/order/access changes.

No backend production code, response shape, schema or runtime configuration needed
changing for this batch. No API restart was required.

## Frontend fixes and observed verification

- Schedule appends validate project, expected next offset and the pinned run before
  starting/merging. A page load cannot supersede an in-flight first-page refresh;
  late results retain the existing latest-request guard.
- Loading/error states cannot masquerade as confirmed empty results. Gantt search
  and no-match messages distinguish loaded work from a fully loaded schedule.
- Task edit drafts remain mounted during access rechecks, with protected fields
  hidden until fresh task permissions succeed. Transient network/server failures
  retain a hidden recoverable draft; confirmed access denial ends the session.
  A tree card alone cannot authorize the canonical editor.
- Task and checklist forms retain their own pending state when a live refresh
  clears shared saving flags. Inputs/navigation stay locked until that write ends.
- An unconfirmed checklist write freezes its original body/idempotency key for the
  existing retry action. A changed capability after a committed transition does
  not incorrectly prevent retrying that original intent. Fresh actions still use
  current capabilities; server authorization remains authoritative.
- Unmounted action-form completions cannot erase a newer draft or close its dialog.

Read-only browser verification on the retained project loaded all 558 Gantt rows
and 106 dependencies, retained collapsed task groups across pages, opened the
correct QA checklist inspector and checked the 559-node Mindmap. The canonical
task form was opened/closed without saving. No workflow POST/PUT probes were made
against that project.

A separate actual React-hook browser harness, with mocked writes and no backend
connection, passed pending-save/cache-clear locking, a simulated 503 uncertain
outcome with identical-body/key retry, retry after the transition removed the
fresh-action capability, and old-session unmount/new-draft/late-success isolation.
These observations do not exhaust every browser timing interleaving or establish
a latency guarantee.

## Checks

Backend targeted scheduling tests: eight passed. Targeted task-view/comment tests:
five passed. Full disposable PostgreSQL/Redis integration/API suite: 171 passed
across 27 files in 121.16 seconds. Unit/compiled HTTP privacy suite: 172 passed
across 34 files, plus ten tooling checks. Typecheck, lint, build, formatting and
whitespace checks passed. Serializer checks retained 288 closed shapes / 156
serializers; API checks retained 125 operations.

All mutation regressions used Testcontainers-created disposable databases, separate
from the retained manual QA project. Frontend implementation and browser evidence
are described above. Final frontend checks passed 163 tests, typecheck, full lint,
formatting/whitespace and API checks (125 adapters / 119 integrations). Its final
production build passed with isolated output, and generated tsconfig/next-env files
were restored to their pre-build state. The frontend-owned evidence is in the
[authorized follow-up section of its QA report](../../archkalinga-frontend-v1.4/docs/qa/process-mapping-2026-12-06.md).

The final build includes nested-draft checkpoints, pending-navigation protection
without a discard bypass, and recording the original checklist retry intent before
awaiting a response so a mid-request remount cannot invent a new request/key. Full
page-reload draft persistence and new layout storage were not introduced.

## Retained QA data

After the read-only browser pass, every recorded core-table/project hash matched
the pre-work snapshot exactly. Counts remain 76 tasks, 482 checklists, 85 accepted
assignments, 492 historical attempts, 106 dependencies and nine project memberships.
The local API remained ready. Hash evidence is in ignored
`.data/workflow-testing/refresh-pagination-before.json` and
`refresh-pagination-after.json`. No service reset, migration, real-provider test,
commit, push or deployment was performed.
