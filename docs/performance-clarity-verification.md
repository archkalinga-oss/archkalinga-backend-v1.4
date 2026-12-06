# Existing-module performance and clarity verification

6 December 2026. Local changes only; no deployment or QA workflow writes.

## Backend changes

Checklist board filtering, literal case-insensitive title search, ordering, counts
and pagination now run in PostgreSQL before public definition fields are hydrated.
Accepted assignment reads cover page tasks only. Confirmed empty pages skip
submission, assignment and advisory reads. Advisory queries select identities,
stages and relations they actually use rather than full checklist definitions.
Current authorization, identity/project locks, transaction boundaries and complete
dependency-warning computation remain unchanged. No response cache, schema,
migration, contract or execution/scheduling semantics were added.

## Controlled measurement

The new disposable PostgreSQL regression uses 76 tasks, 482 checklists with
432-character context, 106 dependencies and accepted submission history. Each path
has one warmup and ten samples, with identical query instrumentation before/after.
Transactions acquire the normal actor/project locks. Bytes below are JSON sizes of
SQL result records, not network transfer bytes or public response sizes.

| Read                                       |        Before |         After |
| ------------------------------------------ | ------------: | ------------: |
| Board full checklist definition rows       |           482 |           100 |
| Task-detail full checklist definition rows |           482 |             7 |
| Board SQL result record bytes              |     2,041,296 |     1,018,551 |
| Task-detail SQL result record bytes        |     1,260,089 |       783,064 |
| Board queries                              |            22 |            24 |
| Task-detail queries                        |            29 |            29 |
| Board median / p95 milliseconds            | 46.30 / 49.97 | 38.70 / 79.46 |
| Task-detail median / p95 milliseconds      | 44.66 / 50.66 | 37.77 / 46.34 |

Board count/page queries trade two additional round trips for bounded hydration.
Timing varied, including a higher board p95; these samples do not establish a
consistent latency improvement or an SLA. The reliable finding is reduced result
volume and full-definition hydration. Regressions enforce hydration bounds and
literal percent, underscore and backslash searches without timing thresholds.

## Coordinated frontend work

Mutation refreshes retain all cached task details because predecessor completion
can change unrelated successor warnings. Overlapping refreshes are coalesced into
an active batch plus one follow-up. Board/tree requests suppress identical active
reads while preserving cancellation replacement and immediate privacy invalidation;
results and authorization are not cached across requests. Existing empty-work and
schedule sections distinguish missing executable checklists, stored duration,
default leaf duration and derived summary dates. No automatic work or completion
was introduced. Final frontend and retained-fixture results are recorded below
after verification.

Controlled frontend regression: 76 cached task details and ten overlapping writes
produce two complete refresh batches (156 GETs) instead of ten (780 GETs), including
fresh successor warnings after completion/reopen. Normal retained-session browser
reloads changed from ten board GETs/two tree GETs to five/one. After the API refresh,
two board samples were 230/472/164/540/78 ms and 202/565/548/153/75 ms (five pages,
all 200). Task-detail samples of 271/862 ms were slower than earlier samples. These
are browser fetch elapsed times including queueing and concurrent work; they do
not establish a latency improvement. Temporary timing instrumentation was removed.

Read-only acceptance verified 558 Gantt rows, 106 dependencies, 76 collapsed task
groups across pages and 559 Mindmap nodes including the five QA leaves. Existing
MEP detail showed stored four days versus derived 6–7 October dates; the unset
change-task duration showed the existing one-day activity default and explicit
zero-day limitation. Empty-manager/nonmanager and child-summary states were tested
with isolated rendering regressions, since the retained completed fixture has no
empty tasks. No new empty task was created for testing.

## Backend checks

All 173 integration/API tests passed across 28 files in 128.76 seconds, using fresh
Testcontainers databases. All 172 unit/compiled HTTP privacy tests and ten tooling
tests passed. Typecheck, lint, production build, 125-operation API contract,
288-shape/156-serializer checks, targeted formatting and whitespace checks passed.
The initial sandboxed unit invocation could not bind local HTTP listeners; the
authorized listener-enabled rerun passed. Only the local API process was refreshed
after checks; readiness returned `ready`. PostgreSQL, Redis, MinIO, worker and QA
history were retained. No migration, provider test or deployment was performed.

Final read-only fingerprints exactly match the pre-work core rows and project:
76 tasks, 482 checklists, 85 assignments, 492 historical submissions, 93 task plus
13 checklist dependencies and nine memberships. The original 477 source items and
five approved QA additions remain intact, with 100% completion unchanged.

Frontend final checks: 166 tests, typecheck, full lint, API checks (125 adapters /
119 integrations), formatting/whitespace and clean isolated production build all
passed. Temporary timing instrumentation and generated configuration changes were
removed. The local stack remains running; no commits, pushes or deployment.
