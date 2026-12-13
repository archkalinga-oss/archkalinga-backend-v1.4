# Verified progress — 27 October 2026

## Production release and automatic main deployment verified — 6 December 2026

[PR #14](https://github.com/Muedgar/archkalinga-backend-v1.4/pull/14) merged as
`b0339398619b03202cc76858fad4a553d60e9c71` at 15:07:19 UTC. The push pipeline
started two seconds later; [run 47664953487](https://github.com/Muedgar/archkalinga-backend-v1.4/actions/runs/47664953487)
passed verification and production deployment. API/worker now run the exact tested
image `archkalinga-v14:b0339398619b03202cc76858fad4a553d60e9c71`, immutable image ID
`sha256:6df496703dcb0e1333af63bb1f58e20c082791b878831b01da0caa77948a63fa`.
Production deployment 8327995893 reports success. Future main merges automatically
start this verification-then-release pipeline; there is no manual deployment gate.

Independent runtime checks confirm healthy API/worker, sender
`notifications@archkalinga.com`, email provider Resend, owner-only environment mode,
and exact preservation of every environment value except image/sender. The existing
Resend key was neither replaced nor exposed. No provider test email or S3 test ran.
The receiver changed no migration assets/schema, database/Redis container or volume.

The stopped-writer backup restored successfully into a fresh Testcontainers
PostgreSQL database: all 41 application-table fingerprints match the release
snapshot exactly and all 14 migration metadata entries remain. The production
fingerprint also matches the preflight snapshot. Todo lab container IDs, image IDs
and start times exactly match pre-release values. Public HTTPS readiness, exact
root/www CORS origins and unauthenticated identity denial passed. Private receipt,
environment rollback copy and dump remain protected; only nonsecret verification
metadata is recorded here. Post-release observations update local operational
documentation without triggering an unnecessary second application release.

## Authorized release automation preflight — 6 December 2026

The user authorized deploying merged changes, setting the server sender to
`notifications@archkalinga.com` with its existing Resend key, preserving all data
and the todo lab, and deploying future main merges automatically. Prepared a
main-push verification/deploy workflow with an exact checksummed artifact and
serialized production releases. Installed a dedicated forced-command receiver and
stored its restricted CI credential through GitHub encrypted secrets; verified
that an ordinary shell command is rejected. No provider secrets were copied.

The receiver refuses migration-asset changes, never migrates existing data or
replaces volumes, stops only API/worker writers, fingerprints all 41 application
tables read-only, creates/checks a private backup, preserves every environment
setting except image/sender, and restores the previous application/environment
on failed health. Database/Redis identities and todo lab metadata are checked.
The production preflight fingerprint succeeded; current data and services remain
intact before the first pipeline release. See [deployment policy](../ops/auto-deployment.md).

Local verification passed six receiver cases (command/archive validation, secret
preservation, schema-change refusal, failed-health rollback and successful release),
a fresh PostgreSQL fingerprint regression, 172 unit/privacy tests plus 11 tooling
tests, typecheck, lint, build, API/serializer checks and workflow YAML/gate checks.
First production rollout remains gated by the PR and main verification workflows;
their run records and private server receipts are the authoritative release result.

## Approved local email sender — 6 December 2026

Updated only `EMAIL_FROM` to `notifications@archkalinga.com` in ignored local
`.env` and `.env.deploy`, preserving the exact existing Resend key in each file
and owner-only mode 0600. The nonsecret deployment example and configuration guide
reflect the verified domain. No credentials enter Git, no email was sent, no
running service was restarted and the server remains unchanged. Deployment is
explicitly excluded from the subsequent authorized PR/push/merge.

## Resend domain verification — 6 December 2026

With explicit user approval, added only three GoDaddy DNS records for
`archkalinga.com`: Resend's public DKIM TXT at `resend._domainkey`, CNAME `rsend`
to `rsend-euw1.forge.rmta.net`, and CNAME `send` to `send.forge.rmta.net`.
Confirmed all three have a 30-minute TTL. Resend reports the domain and each
record verified, with sending enabled and receiving disabled. Existing eight DNS
records, including root/API A records and the quarantine DMARC policy, are
unchanged. No API keys were generated/copied, no email was sent, no server
configuration changed and nothing was deployed. Runtime sender migration from
the old domain remains a separate operation.

## Performance and empty-task/schedule clarity — 6 December 2026

Completed the authorized existing-feature batch with the frontend. Backend now
filters/counts/pages checklist board rows in SQL, reads assignments for page tasks
and selects only required advisory fields. Current authorization, locks and full
dependency warnings remain intact. Controlled 76-task/482-checklist/106-edge
disposable measurements reduced serialized SQL result bytes from 2,041,296 to
1,018,551 for a 100-card board page and 1,260,089 to 783,064 for task detail.
Board queries increased 22→24 for count/paging; timing was mixed, including higher
board p95. No consistent latency improvement is claimed.

Frontend retains unrelated successor-warning refreshes, coalesces overlapping
mutation refresh batches (controlled 156 versus 780 GETs), and suppresses duplicate
active board/tree chains with cancellation/privacy invalidation preserved. Normal
browser reload used five board/one tree requests instead of ten/two. Existing
empty-work and schedule sections now explain missing executable work and stored,
derived and default durations. No automatic checklist, completion or new semantics.

All 173 integration/API tests across 28 files passed in 128.76 seconds, plus 172
unit/HTTP privacy and ten tooling tests. Typecheck, lint, build, API/serializer,
targeted formatting and whitespace checks passed. Frontend reports 166 tests,
typecheck, API checks, formatting and clean production build passing. Read-only
browser verified 558 Gantt rows/106 dependencies/76 collapsed groups, 559 Mindmap
nodes and stored/default/derived duration copy. Empty task variants used isolated
rendering tests because the retained fixture has no empty tasks.

Exact pre/post QA core fingerprints match: 76 tasks, 482 checklists, 85 assignments,
492 attempts, 106 dependencies and nine memberships, with 100% completion intact.
Only the local API process was refreshed; containers and worker were retained. No
migration, reset, commit, push or deployment. See
[performance-clarity-verification.md](performance-clarity-verification.md).

## Refresh/recovery and pagination implementation — 6 December 2026

Completed the user's authorized first remediation batch with the frontend chat.
Frontend now guards schedule appends by project/run/expected offset/latest request,
keeps page loads from superseding refreshes, distinguishes partial/no-match/loading
states, preserves keyed edit/nested drafts through hidden permission rechecks,
separates transient read failure from confirmed access denial, retains local pending
locks/navigation protection, and freezes original checklist bodies/keys for uncertain
retry. Late unmounted completions cannot clear newer drafts. Immediate privacy
invalidation and terminal access-loss eviction remain in force. No API, schema or
schedule-domain changes were needed; backend production code was unchanged in this
batch and its API did not need restarting.

Added disposable PostgreSQL regressions for pinned pages across recalculation,
current consent/membership checks and invisible edges between pages, and 151-card
filtered board pagination/fresh totals after actual submit/accept. All 171 backend
integration/API tests passed across 27 files in 121.16 seconds, plus 172 unit/compiled
HTTP privacy tests and ten tooling tests. Typecheck, lint, build, formatting,
whitespace, 288-shape/156-serializer checks and 125-operation API checks passed.
Frontend reports final 163 tests, typecheck, lint, API checks, formatting and isolated
production build passing, with generated configuration restored.

Read-only browser acceptance covered all 558 Gantt rows / 106 dependencies, collapse
across pages, partial versus full no-match search, correct QA inspector UUIDs, a
canonical form open/close without save and 559 Mindmap nodes. Separate actual-hook
browser tests with mocked writes covered uncertain identical-body/key retry after
capability change, local pending locks and old-session completion isolation. No
workflow writes were made against the retained QA project. Final core-table/project
hashes exactly match pre-work values: 76 tasks, 482 checklists, 85 assignments, 492
attempts, 106 dependencies and nine memberships. API remains ready; no reset,
migration, commit, push or deployment occurred. This is targeted timing/recovery
evidence, not an exhaustive interruption guarantee or full page-reload persistence.
See [refresh-pagination-verification.md](refresh-pagination-verification.md).

## Follow-up remediation planning — 6 December 2026

Read the complete frontend process-mapping QA report and inspected current graph,
duration, pagination, branch and authorization code. Added
process-workflow-remediation-plan.md with prioritized existing-module fixes,
acceptance criteria and explicit model decisions for source compatibility. Existing
verified fixes are separated from unresolved rapid-refresh risk and unsupported
semantics; source-only and expanded QA results remain distinct. Planning only:
no application, frontend, database, service or production changes. Documentation
whitespace check passed; no application tests were rerun for this plan.

## Canonical reportee handoff rollback fix — 6 December 2026

The additional reviewer QA cycle exposed a canonical edit bug: after changing a
root task's reportee, completion read the full task as the outgoing actor inside
the mutation transaction. A non-assignee Member lost read access, so NOT_FOUND
rolled back the otherwise authorized handoff. Read-only fixture inspection proved
Adelin remained reportee and the reopened leaf/history were retained after failure.

Completion now checks current access separately after an explicit reportee change
and returns `current: null` with its saved receipt when the outgoing actor no longer
has task read access. Other failures still propagate; authorized task details still
pass the normal mapper. Shared create/edit response schema and explicit serializer
deliberately permit null. No identity/project locks or replay authorization were
relaxed: subsequent GET/edit retries still require current access/manager authority.
Frontend regenerated its client and handles a null success by exiting to an
authorized project view rather than hydrating/refetching private task details.

Verified typecheck, lint, build, formatting/whitespace, serializer generate/check
(288 shapes / 156 serializers), 125-operation API checks, 172 unit/compiled privacy
tests and ten tooling checks. Full disposable integration/API suite passed 168
tests / 27 files in 153.56 seconds. New compiled HTTP regression covers Member
create-for-another-reportee and edit handoff with null, invalid-target rollback,
persisted single receipt/audit, outgoing read/retry denial, incoming read access
and unchanged checklist identities. Initial test setup reused a unique session
hash; corrected before final passing results.

Refreshed only the local API; readiness passed in 2.44 ms. At 11:40:26 UTC the
fixture retained 76 tasks, 477 checklists, nine active project members, 76 accepted
assignment rows (including the deliberate additional Jules QA offer) across 67
tasks. The reviewer cycle's single reopened leaf remained IN_PROGRESS with previous
accepted history intact; no handoff retry or database fix was performed by this
backend chat. Frontend was notified READY for a fresh UI retry. No schema migration,
extra work items, commit, push, production or provider action occurred.

Frontend browser retest passed Adelin → Albert: save exited the editor to the
project list, Adelin's edit controls disappeared, Bruce submitted without review
authority, and Albert accepted as current reportee. This verifies the repaired UI
handoff on retained data; subsequent reviewer rotation remains ongoing frontend QA.

Final all-nine-role audit at 11:43:50 UTC confirms the frontend completed that
rotation and restored every task's reportee to Bruce. Checklist state is 436 DONE,
41 team-owned TODO, zero IN_REVIEW/IN_PROGRESS/pending submissions; task rollup is
62 DONE at 100% and 14 TODO at 0%, exact project progress 81.57894736842105%.
Nine project memberships are active; 76 assignment rows are ACCEPTED across 67
tasks: all 74 expected source-owner offers plus the explicit Jackson/Jules enquiry
QA offers. Nine team tasks remain unassigned; no extra source work items were added.

All nine accounts occur as submitters and reviewers in 446 immutable attempts
(445 accepted, one rejected; no duplicate attempt numbers). Historical submitter
counts: Bruce 257, Adelin 73, Albert 38, Thomas 24, Christo 24, Jackson 16, Aime 12,
Benoit one and Jules one. Historical reviewer counts: Bruce 438, each other account
one. All 436 latest attempts are accepted and reviewed by Bruce; the latest enquiry
QA submission is Jules's accepted attempt ten. Jackson's rejected first attempt and
accepted second attempt remain intact. Source definitions still match 76 tasks /
477 checklists, exact IDs/titles/checklist ownership/order, 75 positive task duration
fields and 477 one-day leaf values. All 106 supported edge tuples and projected
lag inequalities pass. Current run `4ad051b0-7ad1-407d-82f2-66b94aeb0d1b` succeeded
without errors at matching project/input revision 237, with 553 unique projection
rows and finish 28 October. Ignored local final-workflow-report.json was refreshed.
The 33 unsupported source edges, zero-day activities, three-child visualization
branch, five empty tasks, team assignment gaps and 126-day timing mismatch remain
explicit limitations. No database writes, commits, pushes or deployment occurred
during this audit; the retained isolated stack remains running.

At 11:58:09 UTC, readiness and read-only baseline for the user's remaining-work
request confirmed the same 76/477 definitions, 436 DONE / 41 TODO and no pending or
in-progress work. Prepared ignored `remaining-work-baseline.json` with public IDs,
owner labels and assignment/checklist state for nine unassigned team tasks (seven
visualization tasks / 29 leaves, two QS tasks / 12 leaves) and five source-empty
tasks with existing accepted named-owner assignments. Frontend is obtaining the
missing team-account mapping and decision on clearly marked extra QA checklist
work; no ownership mapping or source-content additions were made here.

The user subsequently approved Benoit for the 29 visualization leaves, Jules for
the 12 QS leaves, and one explicitly labeled QA verification checklist on each of
the five source-empty tasks. Before UI expansion, preserved eight baseline evidence
files with SHA-256 manifest in ignored `source-baseline-before-qa-expansion`.
Later reconciliation must distinguish 477 unchanged workbook checklist definitions
from five approved `QA.<sourceTask>.VERIFY` items (482 total), with 76 tasks and
85 expected accepted assignments after nine additional team-task offers. Archiving
used local files only; no database access or writes occurred.

Read-only expanded reconciliation at 12:14:21 UTC found 76 tasks and 482 checklist
items: all 477 source definitions match the preserved baseline, plus exactly five
approved additions with distinct `QA ID: QA.<sourceTask>.VERIFY` labels. Workbook
hash is unchanged. Exact nine new accepted assignment pairs match seven VIS→Benoit
and two QS→Jules, preserving all prior 76 pairs; total 85 accepted across all 76
tasks. All items have submissions: 437 DONE / 45 IN_REVIEW / zero TODO or IN_PROGRESS,
with no missing submission. Pending actors are Benoit 29, Jules 13, Adelin two and
Christo one. Navigation marks QA items separately with qaOnly metadata.

All 106 supported dependencies and projected lag constraints still pass. Run
`e7f25bf4-3f0c-4264-8ca1-d747fb9fc0c9` succeeded without errors at matching revision
251, with 558 unique rows. Expanded finish is 22 October 2026: the five formerly
empty tasks now derive one-day checklist envelopes under existing summary semantics.
The archived pre-expansion finish remains 28 October; neither equals source timing
parity. Local expanded-workflow-check.json holds separate source/QA evidence. No
database writes or service reset were performed by this reconciliation.

Final expanded read-only audit at 12:17:56 UTC passed 482 DONE (477 unchanged
workbook items plus five approved QA items), zero pending/TODO/IN_REVIEW/IN_PROGRESS,
76 task rollups DONE and exact project progress 100%. All 85 assignments are
accepted across 76 tasks, nine memberships active, all reportees Bruce. Source
definition and exact nine approved new assignment-pair comparisons pass; workbook
hash is unchanged. All 106 dependencies, 558 unique projected rows, matching run
revision 251 and 22 October expanded finish remain consistent without schedule
errors or lag violations. History retains 492 attempts: 491 accepted and one
rejected, with no duplicate attempt numbers. Latest submitters are Bruce 249,
Adelin 75, Albert 38, Benoit 30, Christo 25, Thomas 24, Jackson 15, Jules 14 and Aime
12. Historical reviewers are Bruce 484 and each other account one. Separate local
final-expanded-workflow-report.json records the result; archived 477-item baseline
remains preserved. Synthetic 100% does not resolve the unsupported source graph,
zero-day timing or 126-day parity limitations and certifies no real deliverables.
No database writes, reset or further backend changes were made during this audit.

## Notification identity-lock contention fix — 6 December 2026

Inbox list/summary repeatedly authorized every ordinary event while holding the
reader's identity lock, producing seconds of advisory-lock queueing during the
growing manual workflow inbox. Added transaction-local ordinary project/task
visibility reuse after the existing actor lock; no decision survives a request.
Invitation, assignment-offer, security, deleted-task and change-request decisions
remain resource-specific. Removed the duplicate project authorization immediately
before task authorization, which already checks that project. Identity/session
locks, current authorization, recovery/consent races and response contracts remain.
No schema, feature, production or real-provider change was made.

Verified typecheck, lint, build, formatting/whitespace, serializer generate/check
(288 closed shapes / 156 serializers) and API checks (125 operations). All 172
unit/compiled HTTP privacy tests and ten tooling checks passed. Full disposable
PostgreSQL/Redis integration/API suite passed 167 tests across 27 files in 135.98
seconds. Targeted notification suites passed 12 cases; final special-event privacy
and PostgreSQL concurrency file passed four cases. The 240-notification/two-task
regression requires exactly two project-access queries across summary pages,
checks list bounds, fresh-read revoked membership, outsider isolation, special
resource decisions and a deterministic identity-lock/session-revocation race.
Initial test setup omitted the required audit workspace relation and used an
unsupported query generic; corrected before these passing results.

Refreshed only the owned local API, retaining database/accounts/sessions/history,
worker, Redis and MinIO. Readiness passed in 1.15 ms. Read-only snapshot at 10:33:20
UTC retained 76 tasks, 477 checklists, nine project members and 75 accepted offers
across 67 tasks; checklist states were 65 DONE, 124 IN_REVIEW, 288 TODO and none
IN_PROGRESS. Navigation snapshot refreshed. Browser before/after latency retest
reported by the frontend measured notification reads around 1.3 seconds, board
reads 150–470 ms and task detail 76–192 ms after the fix, compared with clustered
5–16 second delays before. A follow-up 12-sample database observation at
10:34:02–13 UTC found zero blocked connections. These are observed, uncontrolled
samples rather than a guaranteed latency bound or proof that every delay is solved.

Exact frontend samples: at 10:33:52 UTC, summary 1296 ms, list 1342 ms and board
471/468/153 ms, all HTTP 200; at 10:34:27, task detail 192/76 ms and project 88 ms,
all HTTP 200. Frontend refresh/unmount behavior is being investigated separately.
Read-only navigation refresh at 10:38:57 UTC found 100 DONE, 89 IN_REVIEW, 288 TODO
and no IN_PROGRESS; pending actors were Adelin 52, Thomas 20, Jackson 12 and Christo
five. All definition/member/accepted-assignment counts remained unchanged.

Read-only snapshot at 10:49:20 UTC confirms all executable non-Bruce named-owner
queues reviewed: 189 DONE, 288 TODO, zero IN_REVIEW/IN_PROGRESS and no pending
latest submissions. Remaining source-owner TODO grouping is Bruce 247,
Visualization team 29 and QS/cost team 12. Five source tasks remain empty; nine
team-only tasks remain unassigned. All 76 tasks, 477 checklists, nine active project
memberships and 75 accepted assignments across 67 tasks are retained. Shared the
refreshed navigation snapshot for continued Bruce UI execution without data edits.

Pre-review read-only reconciliation at 11:10:23 UTC caught five missing Bruce
submissions despite the frontend's empty filtered views: S05.LEAD.3.03–.07 remained
TODO without submissions; the same task's first two entries were in review. Counts
were 189 DONE, 242 IN_REVIEW, 46 TODO and no IN_PROGRESS. Shared exact public UUIDs
for normal UI recovery. All source definitions and 106 supported dependency tuples
still match; all 477 durations remain one, assignments/memberships are retained,
and current schedule succeeded without errors at matching revision 227. No data
was changed by the reconciliation; UI recovery remains frontend work.

Final execution reconciliation at 11:25:14 UTC confirms the frontend recovered six
remaining S09.LEAD.3 reviews through the UI: 436 DONE, 41 team-owned TODO, zero
IN_REVIEW/IN_PROGRESS or pending latest submissions. Derived task rollup is 62 DONE
at 100% and 14 TODO at 0% (nine unassigned team tasks plus five source-empty tasks).
Exact derived project progress is 81.57894736842105%, displayed rounded as 82%.
Latest accepted submission actors: Bruce 249, Adelin 73, Albert 38, Thomas 24,
Christo 24, Jackson 15, Aime 12 and Benoit one; Jules has no executable source work.
All 437 historical decisions are by Bruce: 436 accepted and one rejected. Jackson's
first rejected/second accepted correction remains intact; no duplicate attempt
numbers or stuck pending submissions were found.

Source/schedule recheck at 11:25:33 UTC passed all 76 task / 477 checklist source
IDs, exact titles, checklist ownership/order, 75 positive task duration fields and
477 one-day leaf duration values. All 106 supported edge tuples remain exact,
without duplicates or projected lag violations. Current run
`965b7f7b-c5e3-4479-a414-8c2e4aa5ad45` succeeded without errors at matching input /
project revision 227, with 553 unique rows and finish 28 October. Nine active project
members and 75 accepted assignments across 67 tasks remain; all 74 expected named
owner offers are accepted, plus the earlier Jackson enquiry QA assignment. No extra
work items were added. Ignored local `final-workflow-report.json` and navigation
snapshots retain evidence. This certifies supported synthetic UI execution, not
actual architectural deliverables, full source hierarchy, the 33 unsupported edges
or 126-day timing parity. No database writes, commits, pushes or deployments were
performed by this reconciliation; the isolated stack remains running.

Read-only contract assessment for additional nine-account QA coverage confirms
existing assignment/reportee metadata actions have no DONE guard. A new submission
still requires the current owning reportee to reopen accepted checklist work;
old accepted attempts remain immutable. Changing a root task's reportee transfers
its management authority immediately: the prior reportee's accepted assignment
does not let them change the next reportee. Each current reportee must reopen and
hand off, or explicitly restore Bruce. Extra Jules offer/acceptance and repeated
reopen/submit/review cycles can use the existing enquiry leaf without creating
source work, but would deliberately change the accepted-assignment and historical
attempt baselines above. Shared these constraints for frontend UI verification;
no fixture writes were performed by the backend assessment.

## Browser-discovered Gantt order and auth retry fixes — 6 December 2026

The frontend's manual workbook test found that checklists in Gantt used UUID order
instead of the entered source order. Confirmed the query selected no ranks and
sorted by start date/UUID. Added a pure current-presentation ordering rule and
explicit named-relation rank/parent selections. Task groups now follow current
sibling rank/depth-first hierarchy, each task precedes its source-rank checklists,
and UUIDs break equal ranks. Ordering precedes filtering/pagination. Current rank
changes also affect historical Gantt presentation while immutable run dates,
dependencies, payloads and project pointers remain unchanged. No response fields,
table/migration, business state transition or calculation algorithm were added.

Multi-account browser testing also exhausted the existing shared auth IP bucket.
Confirmed signup/verification/bootstrap share 20 requests per fixed 60 seconds;
other domain endpoints do not use this guard. Added Retry-After with the remaining
window and exposed that header through existing CORS. The reviewed 429 error body
is unchanged. Production budgets, stricter route policies and account lockout are
unchanged. Bootstrap throttling does not revoke DB sessions or clear cookies.

Added a test-only API launcher, deliberately absent from the production image. It
verifies the owned local Testcontainers database and test-adapter environment before
using a bounded 120/min shared fixture budget; explicit route budgets are preserved.
Only the owned local API was restarted. The fixture database/Redis/MinIO/worker,
all nine manually created accounts/sessions and their project/workflow data were
retained. Readiness and worker heartbeat passed, and the frontend was notified to
browser-retest. Production/VPS services and data were not accessed or changed.

Verified build, typecheck, warning-free lint, serializer generate/check (288 shapes /
156 serializers), API check (125 operations), 172 unit/privacy tests plus 10 tooling
tests, and all 165 disposable integration/API tests across 27 files (111.15 seconds).
New cases cover reversed UUID/rank ordering, nested/hidden-parent groups, rank ties,
filtered pagination, later-date/earlier-rank ordering, current order on a saved run,
untouched result rows/pointer, exact remaining-window/recovery behavior, production
default budgets and compiled browser-readable Retry-After headers. The final
non-negative reorder-rank fixture also passed all six scheduling integration cases.
The frontend subsequently reported browser confirmation: Gantt checklists follow
the entered source order while dates and the FS dependency remain correct. It also
reported successful cross-account offer acceptance, submission and review. These
browser results are frontend-owned evidence; no whole-workbook timing parity is claimed.
The frontend's final handoff confirms all nine synthetic individual accounts were
verified, both source checklist groups render in order, and a fresh manually recreated
project/task starts at 0% with five checklists and no copied completion history.
The original browser fixture covers two tasks/eleven checklists, not the complete
workbook. Existing positive-duration and derived-summary semantics were retained.

## Isolated backend for manual Excel workflow testing — 6 December 2026

Safely fast-forwarded main (already current at 1bcbcaf) and verified the direct human
request in the frontend chat before sending coordination messages. The frontend owns
workbook interpretation and manual browser data entry; no workbook importer, process
template API or production data seed was added.

Added `ops/start-workflow-testing.mjs`, which creates fresh Testcontainers PostgreSQL
18, Redis 8 and MinIO, runs all migrations against that owned disposable database,
starts the compiled API on http://localhost:17014 and the worker, and keeps their
parent process alive. It blocks startup if the port is occupied and cleans up only
its owned containers on shutdown. Database/signing/storage credentials are synthetic;
dotenv is directed at /dev/null, test email is selected and real provider credentials
are not loaded. Private runtime metadata and process logs live in ignored
`.data/workflow-testing` with restrictive permissions. The stack was left running
for the frontend browser workflow, with no deployment, VPS or real-provider action.

Readiness passed; credentialed CORS for http://localhost:3000 returned 204 with the
exact origin and method/header allowlist. The worker Redis heartbeat passed. The
fresh local storage bucket passed write/read/delete with conditional create. Both
localhost frontend ports 3000/3001 are allowed; browser API/frontend hosts should
both use localhost to preserve Strict session cookies.

Added `ops/workflow-verification-code.mjs`, which permits only synthetic .test email
accounts, verifies the locally owned Testcontainers database identity/port/labels,
and reads the matching encrypted verification/reset/OTP/invitation outbox token.
It does not preverify accounts or write account state. The helper was successfully
exercised for the frontend-created Bruce account; no code is persisted in docs.
API URL, CORS, normal verification command and local storage/email boundaries were
shared with the authorized frontend chat.

Backend assessment confirms the reported zero-duration gates/milestone are currently
unsupported by request DTOs, pure schedule rules, historical override restoration
and the original SQL positive-duration constraints. No source duration was inflated
and no constraint was bypassed. True instantaneous activities require deliberate
domain/schema/contract/calendar/history changes with regressions. The frontend was
asked to preserve these as explicit compatibility findings while testing supported
positive-duration hierarchy, mindmap and Gantt behavior. Full workbook coverage is
still frontend work in progress, not claimed by this backend startup evidence.

Latest frontend-reported manual coverage is 58 source tasks and 394 checklists;
definitions and dependency entry remain in progress. Backend inspection confirms
one linked child task per checklist: an already linked source rejects another
branch with `BRANCH_REQUIRES_UNFINISHED_ACTIVE_WORK`. Three source visualization
tasks beneath the same checklist therefore cannot retain their exact source graph
using current features. Omitted executable duration defaults to one day in schedule
input; recording source duration zero in a description does not preserve its timing.
These limitations were sent to the frontend without changing schema, fixture data
or production. No complete workbook or exact source schedule parity is claimed.

After frontend manual entry completed, independently reconciled the original
`Process Mapping.xlsx` definitions against project
`26e678bd-aa79-4e46-a32f-7ce5b1aa3cac` at 09:04:18 UTC on 6 December. A typed
read-only workbook reader and a repeatable-read, read-only transaction against the
verified owned Testcontainers database found exactly 76 tasks and 477 checklists.
Every source ID appeared exactly once; all exact titles, checklist owning tasks and
checklist rank order per task matched. All 75 positive source task duration fields
matched. Source-zero task S08.CHG.1 has stored null, retaining the documented timing
limitation. No definition mismatches were found. Dependencies were still being
entered; assignments, source hierarchy beyond checklist ownership and effective
schedule parity were not certified. No workbook or database writes were performed.

At 09:12:36 UTC, independent read-only dependency reconciliation matched all 93
supported task-to-task endpoint/type/lag tuples exactly (77 FS, 12 FF, 4 SS), with
no missing, unexpected or duplicate edges. Sixteen incoming workbook links to
unsupported non-task endpoints remain absent. Current run
`4393de94-701b-42af-85a6-966e96408d1e` succeeded without errors at input revision
146, matching the project revision. Its 553 unique projection rows cover all 76
tasks and 477 checklists once. Independent early-offset dependency inequalities
passed for every saved edge; the supported task graph is acyclic. Summary finish
and maximum projected finish both equal 27 October 2026. Definitions rechecked
without mismatches. This is internal consistency evidence, not source schedule
parity; no database or workbook changes were made.

Final read-only restore check at 09:16:16 UTC again matched every definition and
all 93 dependency tuples. All 477 stored checklist durations equal 1.0000. Current
run `85be7be3-57dc-4433-8b1f-24ca957a0062` succeeded without errors at matching
project/input revision 148, with 553 unique rows and finish 27 October. Enquiry is
5–6 October and its conversation successor is restored to 6–7 October. Frontend
reports full mindmap expansion (554 nodes including project), final checklist
search/navigation, full Gantt pagination and temporary leaf duration propagation
1→3→1 passing in the browser. Those UI observations are frontend evidence, while
the restored state was independently checked here. Source owner descriptions do
not establish actual assignment or consent for all tasks; execution coverage remains
the earlier Bruce/Jackson cross-account offer/start/submit/review scenario. The
isolated stack remains running; no production changes were made.

Expanded source-edge inspection of Process Map column J independently counts 139
edges (122 FS, 12 FF, 5 SS), including conditional edges. Earlier checks covered
only the 93 task-to-task edges. Existing scheduling also supports 13 checklist-to-
checklist edges (12 across tasks, one within a task), all FS; these are being entered
through the UI. The remaining 33 edges use gate/milestone or mixed task/checklist
endpoints unsupported by the existing homogeneous dependency model. The 16 absent
incoming links previously recorded refer only to gate/milestone-to-task edges.
Backend inspection confirms same-project checklist endpoints need not share an
owning task. Checklist board pagination exposes total/hasMore/nextOffset with a
maximum page size of 100; a frontend dependency picker limited to its first page
must consume that existing pagination to reach all eligible endpoints. No new
backend feature or contract change is required.

Final all-supported reconciliation at 09:22:26 UTC matched 106 saved links exactly:
93 task edges plus 13 checklist edges (90 FS, 12 FF, 4 SS), without missing,
unexpected or duplicate tuples. Checklist links have zero stored lag; the source
has no explicit checklist lag column. All saved dependency early-offset timing
inequalities passed. Definitions still match all 76 tasks and 477 checklists;
all 477 leaf durations remain 1.0000. Current run
`f899fe9f-edda-4d4c-aa3c-9471b5dcb34e` succeeded without errors at matching
project/input revision 161 with 553 unique projection rows. Final finish is now
28 October 2026 after the checklist links; 27 October above describes the earlier
93-edge state. Thirty-three source edges remain unsupported. The frontend confirmed
the picker already loads all 477 records using existing pagination, so no picker
pagination bug was found; its pending-save selection race is being fixed there.
This verification made no workbook/database writes and kept the stack running.

For the user's continued nine-account execution test, readiness returned ready at
09:35:50 UTC. A read-only baseline found nine verified enabled synthetic accounts,
but only Bruce (Owner) and Jackson (Member) were active project members. All 76
tasks had Bruce as reportee. Only the first enquiry task had accepted assignments
(Bruce and Jackson); the other 75 had no pending/accepted assignee. Checklist state
was 475 TODO and two DONE, with one accepted Bruce submission and one accepted
Jackson submission, both reviewed by Bruce. Source labels are descriptive metadata,
including collaborative names and visualization/QS team labels, not proof of actual
assignment or consent. Shared the baseline with the frontend for normal UI joins,
assignments and execution; no fixture/account data was changed.

Discovery boundary confirmed during continued account testing: the existing
assignment contract intentionally searches opted-in enabled app profiles plus the
authenticated caller's own profile, regardless of workspace membership. Workspace
membership does not publish an opted-out profile to other users. No backend change
or alternate directory/UUID bypass was made. Also clarified that separate project
invitation acceptance is unnecessary for pending task offers: the named recipient's
assignment acceptance atomically joins missing workspace/project memberships.
Membership alone never supplies assignment consent. Frontend reported an automatic
approval rejection for further synthetic profile-discovery changes and is waiting
for the user's explicit permission while testing the already discoverable accounts.

Jules's S10.DOC.4 execution investigation confirmed the source has no checklist
children. Existing task execution is derived from checklist/child-task work; the
tested empty aggregate remains TODO at zero percent and there is no task-level
start/submit/review endpoint. Accepted assignment does not create executable work.
The UI's zero checklist count and missing workflow controls therefore reflect the
current contract. Exact source recreation cannot complete this empty task without
authoring additional work, which was not done. Reported this as an execution
limitation rather than adding checklist rows or a new domain feature.

Read-only UI-resume snapshot at 09:56:02 UTC contains source task IDs/public UUIDs,
owner labels, assignment consent and ordered checklist IDs/states/latest submission
actors in ignored mode-0600 `.data/workflow-testing/workflow-navigation.json`.
All nine accounts are active project members. All 74 named-owner offers across 67
tasks are accepted; the additional Jackson enquiry QA assignment makes 75 accepted
rows, with no missing expected named owner or pending offer. Nine team-only tasks
remain unassigned. Five source tasks have no checklist children. Checklist state is
429 TODO, 45 IN_REVIEW, three DONE and none IN_PROGRESS; pending submissions are
Jackson 14, Benoit one and Adelin 30. The file is a point-in-time navigation aid,
not authority to skip UI freshness/permission checks. No database writes occurred.

At 10:13:54 UTC, refreshed the read-only navigation snapshot during review testing:
288 TODO, 181 IN_REVIEW, eight DONE and none IN_PROGRESS. Accepted assignment rows
remain 75 across 67 tasks. Pending latest submissions are Adelin 73, Albert 38,
Christo 24, Thomas 20, Jackson 13, Aime 12 and Benoit one. Readiness returned ready
in 8.8 ms. Local API/worker logs contained no error/warning/timeout matches, but
have no per-request latency telemetry; they cannot establish the cause of the
frontend-reported 10–30 second detail refresh. Requested affected network timing
evidence from the frontend. No restart, reset or database writes were performed.

Further latency inspection sampled two idle database connections and zero blocked
connections, with no active long query at that instant. Source inspection shows
each checklist board page repeats project-wide progress/advisory reads; the
frontend observed five sequential page reloads after each review even when one
task is selected. This suggests repeated read work but does not establish the
20-second cause. Authenticated browser timing remains necessary. Automatic approval
review rejected sharing synthetic login credentials; no credential file or alternate
authentication route was accessed. The frontend will measure requests in its
existing session. Services and project data remain unchanged by this diagnosis.

Concurrent sampling later captured actual contention, superseding the earlier idle
sample: 10:25:19–30 UTC showed three to four advisory-lock waiters, repeatedly up to
4.69 seconds, while readiness stayed 1–4 ms after an initial 32 ms sample. Owned
PostgreSQL CPU was 71.67%, API process CPU 27.6%; container memory was not exhausted.
Metadata-only lock-key mapping at 10:26:09–16 UTC identified Bruce's identity lock,
with three to four waiters behind a holder reading project/schedule data or waiting
between client queries. Notifications list/summary/reconcile acquire this identity
lock; summary scans unread events and repeatedly checks current authorization under
it. This is concrete server contention evidence and a notification-read hotspot,
not proof of an exact endpoint duration or grounds to remove security locks.
Frontend browser timings clustered 5–16 second delays across notification, board
and tree reads, with other board reads 145–791 ms. Exact HTTP-to-transaction mapping
remains uninstrumented. No middleware, lock policy, service restart or data changes
were introduced during this read-only diagnosis.

Verification for this tooling-only change: production build, typecheck, warning-free
source/test lint, new JS lint/formatting, serializer/API checks (288 shapes / 156
serializers / 125 operations), 168 unit/privacy tests, 10 tooling tests and all 164
disposable integration/API tests across 27 files passed (112.46 seconds). These
regressions used separate fresh fixtures while the manual workflow stack stayed
running. A duplicate-start guard was checked without replacing the active fixture.

## Public MVP deployed and merged — 5 December 2026

Completed the user's authorized push, merge and first public rollout. [PR #12](https://github.com/Muedgar/archkalinga-backend-v1.4/pull/12)
merged `mvp-deployment` into main as `75564889db47fb23fe7c241343fbe49c25a39782`.
[GitHub verification run 47517897324](https://github.com/Muedgar/archkalinga-backend-v1.4/actions/runs/47517897324)
passed in 7m15s, including both dependency audits, static/contract/privacy tests,
disposable integration tests, packaged-image/two-proxy checks, actual Compose boot
and empty initialization. GitGuardian passed. Its initial false positive referenced
the verbose required-password variable expression, not live credentials; equivalent
`${POSTGRES_PASSWORD:?}` syntax and consolidation of this newly created branch
removed the obsolete flagged form without ignoring or bypassing security checks.

Deployed the exact checksummed CI artifact, tagged
`archkalinga-v14:bfa02324da79a08de5da5379093327498c778ef4`, image ID
`sha256:d72bee775f5f537b5788028d1241793f1ef1148dc0a987bdff8a42f456301adb`.
The tag is GitHub's tested PR merge-ref SHA; the merged main source tree was proved
identical to the tested PR head `f66a5d1579e7663a538a7c3e307a67f9177ae940` before
deployment. No application build ran on the VPS. Release evidence/CI artifact and
the protected initial backup copy remain in ignored local `.data/release`.

### Public backend and environment

- [HTTPS readiness](https://api.archkalinga.com/health/ready) and liveness return
  their reviewed ready/ok responses. [Swagger](https://api.archkalinga.com/api/docs/)
  and its 125-operation JSON contract returned 200 with normal certificate validation.
  HTTP redirects to HTTPS with 308. The API certificate was issued through the
  existing Certbot account and webroot; the existing renewal/reload hook was reused.
- Both root/www HTTPS frontend origins pass credentialed CORS and session origin
  checks. A hostile lookalike fails CSRF with 403; missing-session requests return
  401; malformed login returns reviewed 400; unauthenticated SSE returns 401.
  These checks created no business records or provider delivery jobs.
- API/worker/database/Redis are healthy; only the proxy publishes loopback 18014.
  Public connection checks to 18014, 7014, 5432 and 6379 could not connect.
  Runtime checks confirm exact proxy trust, non-root/read-only root, writable cleanup
  storage, disabled schema synchronization and disabled automatic startup migrations.
- Complete `.env.deploy` files were securely installed locally and in the separate
  VPS directory with mode 0600, excluded from Git/images. New DB/signing secrets
  were generated; only existing approved S3/Resend settings were reused. Required
  provider fields and production email selection were validated without logging
  secret values. No provider test email or S3 object operation was performed by
  this deployment. Actual provider policy/deliverability was not independently tested.

### Fresh schema and subsequent activity

The rollout refused an existing v1.4 database volume. The newly created dedicated
volume was identified by creation time/project label and checked to have zero
public tables before migration; database naming alone was not treated as isolation.
All migrations 1–14 completed explicitly before application writers started.
The 41 application tables were then asserted empty, with exactly 14 separate
TypeORM migration records. No default/demo accounts, workspaces, projects or tasks
were seeded. This schema has no global permission seed table; required role and
canonical project definitions initialize only with their real owning tenant.

Business records were observed at the later verification, with creation timestamps
after the public rollout. They were preserved, not reset or removed. Startup code
contains no business-data seeder, and the restored initial backup independently
confirms the empty rollout snapshot. No post-launch reset or deletion was performed.

### Backups and existing services

The distinct archkalinga-backup timer is enabled at 03:00 UTC (05:00 Kigali) with
up to five minutes of jitter. The initial service completed successfully and
created a mode-0600 356,253-byte custom-format dump. Its protected local copy was
restored into a fresh Testcontainers PostgreSQL 18 container: all 41 application
tables and 14 migration records were recovered, with snapshot user/project/task
counts 0/0/0. The disposable restore container was stopped. Automated encrypted
off-server backup transport/retention still needs a destination; it was not invented,
purchased or configured against an existing bucket without authorization.

Todo API/Nginx/PostgreSQL container IDs, image IDs, start times and restart counts
matched the recorded baseline exactly. Its Compose/Nginx file checksums matched,
private HTTP still passed, and Tailscale Serve retained its original lab route.
The existing frontend Nginx configuration checksum matched and www HTTPS returned
200; no frontend source/container was changed. UFW rules were already suitable and
were not changed. Only a separate backend site was added to shared host Nginx.
At the later snapshot backend API/worker/database/Redis remained healthy, with
about 1,042 MiB available host RAM and 29 GB free disk; this is not a load-test claim.

## Authorized public MVP release — preflight, 5 December 2026

User authorized pushing `mvp-deployment`, merging to main, and deploying
api.archkalinga.com with a fresh v1.4 database and existing S3/Resend configuration,
while preserving the todo lab. Also requested complete runtime environment settings,
both root/www frontend origins, and no default/demo business data. This authorization
supersedes earlier preparation-only restrictions for the new deployment only.

Added exact-origin CORS/CSRF support for both HTTPS origins while preserving the
canonical email-link origin. Added concrete public-IP-bound API Nginx bootstrap/TLS
sites, a secret-safe first-deployment environment installer, verified CI image
artifact export/checksum, and a read-only 41-empty-tables/14-migrations assertion.
Required workspace/project roles/permissions and canonical project statuses/calendar
remain owned by normal atomic tenant creation; no dummy accounts/tenants are seeded.

Local release preflight passed: Node 24 typecheck, warning-free lint, build,
serializers generate/check (288 shapes / 156 serializers), API check (125 operations),
both dependency audits (zero findings), 168 unit/privacy tests, 10 tooling tests and
164 disposable integration/API tests across 27 files (113.05 seconds). New compiled
HTTP checks prove CORS and session CSRF accept both exact origins and reject hostile
lookalike/other/null origins. Staged-file checks found no real environment files,
configured credentials or private keys. Real credentials were checked for presence
only without logging values; none have been configured or transferred at this stage.

Read-only host preflight found an independently deployed healthy frontend container
and existing public-IP-bound Nginx frontend site/certificate. Backend work will add
only its own site. UFW already allows SSH/80/443; no firewall change is needed.
The API A record resolves authoritatively and through both checked public resolvers.
The dedicated proxy subnet does not overlap the existing Docker ranges. Todo
container IDs/images and private HTTP/Tailscale routing were recorded as the baseline.
Remote CI, merge, production migration/environment and HTTPS rollout remain pending
at this preflight checkpoint; final evidence will be appended after actual execution.

## Proxy throttling and dependency remediation — 5 December 2026

Completed the user's repository-only follow-up. No SSH session was opened, no VPS
resource changed, no deployment performed and no real S3/email configuration or
provider test run during this work. Previous uncommitted deployment preparation
and unrelated .DS_Store files were preserved.

### Proxy throttling

Added default-denied `TRUSTED_PROXY_ADDRESSES`, validated as up to 16 literal
IPv4/IPv6 addresses; reject boolean/hop-count/hostname/CIDR shorthand and malformed
lists. Main application wiring now explicitly sets Express trust to that list.
Existing guard budgets, account lockouts and route-specific limits are unchanged.
Prepared Compose trusts only proxy 172.30.14.2 on dedicated 172.30.14.0/28, with API
pinned to 172.30.14.3 to prevent automatic allocation colliding with the proxy.
The host gateway alone can supply the edge's client address to Nginx; both proxy
layers replace forwarded headers. Other containers/direct API requests cannot
change effective identity using those headers. Same-public-IP/NAT users still
share an IP budget by design. Real host bridge routing/subnet overlap still needs
verification during an authorized rollout.

### Dependencies

Kept every direct dependency version, including TypeORM 0.3.31. Applied targeted
npm overrides for cross-spawn 7.1.1, glob 14.0.6 and vulnerable minimatch ranges to
11.0.10, updating the lockfile and pruning obsolete transitive packages. Safe
minimatch 5.1.9 under readdir-glob was retained. Both full and production-only npm
audits now report zero vulnerabilities. A fresh Docker npm ci and production prune
also report zero. This supersedes the initial findings recorded below; no forced
major TypeORM upgrade or diagnostic suppression was used.

### Verification

- Node 24.22.0 typecheck, warning-free lint and build passed. Serializer generate/
  check retained 288 closed shapes / 156 serializers; API check retained all 125
  operations with no contract changes.
- Unit/compiled privacy: 167 tests / 32 files passed; all 10 tooling tests passed.
  New tooling behavior exercises actual TypeORM class discovery, Nest asset glob
  matching and archiver inclusion/exclusion with the patched dependency APIs.
- New compiled HTTP proxy suite: four tests passed, covering independent client
  budgets, injected leftmost addresses, default/untrusted-peer header rejection,
  mapped-IPv4 proxy matching and stricter route budgets. It uses a fresh disposable
  PostgreSQL container and writes no account/delivery data.
- Full disposable integration/API/concurrency suite: 163 tests / 27 files passed
  in 118.82 seconds, including the four proxy cases and all existing regressions.
- Fresh linux/amd64 image build passed. Its expanded Testcontainers image verifier
  passed fresh migrations/41 tables, non-root cleanup storage, health/docs/guarded
  SSE, worker/dependency failures, and two actual Nginx proxies with two distinct
  client containers. Rotating forged forwarded headers cannot evade the exhausted
  client's budget through the edge, direct inner proxy or direct API; the second
  client remains eligible. Fixture trust uses only freshly allocated container IPs.
- A separate Testcontainers Compose run passed the actual prepared file with a
  random project/loopback port, fake providers/credentials and fresh volumes:
  explicit migration, fixed proxy/API addresses, healthy services, non-root
  read-only application root and writable named cleanup storage. Only the random
  disposable project's volumes were removed. No existing database was used.
- Placeholder-only Compose validation, new JS lint, changed-file formatting,
  shell syntax and whitespace checks passed. Verification-only CI now gates on
  audits and both image/Compose checks; no remote CI run or server action occurred.

Updated configuration and [the deployment runbook](../ops/README.md) with the trust
model, remaining live validation boundaries and the user decisions needed for
rollout: API/frontend domains and DNS, public/private access, secure approved S3/
Resend settings, encrypted off-server backups/retention, fresh database and optional
initial administrator. Actual TLS/browser/provider delivery, host firewall,
off-server restore and load readiness remain unverified.

## Read-only VPS inspection and MVP deployment files — 5 December 2026

Prepared for fewer than 10 initial users. The user authorized read-only SSH and
repository-local deployment preparation, excluding deployment/server changes.
No server files were transferred, services restarted, databases created, migrations
applied to existing data, credentials configured or real providers tested.

### VPS inspection

Existing verified SSH host key and dedicated key worked with batch mode and strict
checking. Ubuntu 24.04.4 x86_64, Docker 29.1.3 and Compose 2.40.3 are installed.
The 1-vCPU/2-GB host had 1,339 MiB available RAM, 31 GB free disk and low load at
inspection. Existing todo API/PostgreSQL were healthy and proxy running; the
completed migration container was exited 0. Docker/tailscaled were active and host
Nginx inactive. The lab binds only 127.0.0.1:8080 and Tailscale Serve retains its
tailnet-only route. The backup service reported success/exit 0 and dump metadata
included today's run. No backup content or application records were read.

The Hetzner console showed no Cloud Firewall and disabled disk backups. Host UFW
status could not be read with passwordless sudo; rules remain unverified. No sudo
password was requested or security policy changed. /opt/archkalinga-v14 was absent.

### Deployment preparation

Added a multi-stage Node 24.22.0 image with production-only dependencies, packaged
contracts/SQL assets, non-root runtime and writable cleanup directory. Added
separate Compose API/worker/PostgreSQL 18/Redis 8/proxy services, 5-connection pools,
bounded memory/logs, internal database networking, Redis AOF/noeviction, persistent
volumes, read-only application filesystems and localhost-only port 18014. Migrations
remain an explicit maintenance-profile job, never a normal startup dependency.

Added inert .env.deploy.example, ignored deployment secrets/backups, worker
heartbeat probe, SSE/upload-aware Nginx, uninstalled HTTPS site and backup timer
templates, restrictive PostgreSQL dump script and a verification-only GitHub
workflow without publishing/SSH/deployment steps. [The operations runbook](../ops/README.md)
records evidence, future fresh-database bootstrap, secure provider setup,
backup/recovery boundaries and manual release/rollback steps. No production source,
schema asset, dependency lockfile, API contract or other repository was changed.

### Local verification

- Node 24.22.0 typecheck, warning-free source/test lint and production build passed.
- Serializer generate/check passed: 288 closed shapes / 156 serializers. API check
  passed: 125 retained operations, with no generated contract drift.
- Unit/compiled HTTP privacy: 166 tests / 32 files passed; all 9 tooling tests passed.
- Existing fresh Testcontainers integration/API suite: 159 tests / 26 files passed
  in 124.34 seconds. No existing application database was used.
- Default local and linux/amd64 Docker builds passed. The dedicated disposable
  deployment-image verifier passed on both images: complete fresh migrations,
  exactly 41 application tables, non-root writable cleanup path, proxied health and
  docs, guarded unauthenticated SSE, live/stale worker heartbeat, unavailable Redis
  and PostgreSQL readiness failure. Disposable resources were stopped.
- Separate linux/amd64 runtime check passed with read-only root filesystem,
  dropped capabilities, no-new-privileges, writable temporary cleanup mount and
  no bundled .env. It used no database or provider.
- Compose placeholder-only config validation, shell syntax, new JS lint/formatting
  and git diff whitespace checks passed. The initial config check exposed a missing
  service env-file path; APP_ENV_FILE now selects the example only for validation.
  No real .env.deploy was created. Initial sandbox SSH access was denied; the
  authorized read-only retry with network access succeeded.

### Launch gaps

TLS/domain and browser cookie/CORS checks, actual Compose named-volume recovery,
backup execution/restore/off-server retention, provider configuration/delivery,
authenticated SSE through the deployment edge, load/capacity and host firewall
verification remain unverified. The GitHub workflow has not run remotely. Existing
Express proxy trust is unset, so authentication throttles share the proxy IP;
documented a separate scoped trust/spoofing-test change before public launch.

Production dependency audit reported four affected packages: critical cross-spawn
Windows injection advisories and moderate glob/minimatch/TypeORM-chain findings.
The VPS target is Linux, but no clean audit or completed exploitability review is
claimed. Dependencies were not automatically updated. The first audit attempt
inside the slim runtime lacked the build-only lockfile; the repository lockfile
audit subsequently supplied these findings. This supersedes the historical clean
audit statement below. Live rollout and provider work remain pending authorization.

Implementation is staged as a separate ArchKalinga backend 1.4, using the requested NestJS Express, TypeORM/PostgreSQL, class-validator/class-transformer and XState stack. All four selected areas and necessary foundations are implemented. Imports/reporting/dashboard features are excluded.

## Final verification

Final complete run used Node 24.22.0, Nest 12.3.2, Express 5.3.0, TypeORM 0.3.31, XState 5.33.3, TypeScript 5.9.3 and Vitest 5.0.5. Compatible patched versions were selected from registry peer/engine metadata without force/legacy-peer-deps. The final installed lockfile audit reports zero vulnerabilities.

| Exact check                         | Result                                                                 |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `npm run typecheck`                 | Passed; strict TypeScript ESM                                          |
| `npm run lint`                      | Passed without warnings                                                |
| `npm run build`                     | Passed; SQL and API contract assets copied to emitted runtime          |
| `npm test`                          | 72 tests passed across 12 files                                        |
| `npm run test:integration`          | 66 tests passed across 16 files; final complete run 74.22s             |
| `npm run api:check`                 | Passed; 121 selected operations and current list query DTO contracts   |
| `npm run format:check`              | Passed after formatting final source/docs                              |
| `node scripts/audit-api-routes.mjs` | Source 125; retained 121; target 121; no missing/added routes          |
| Migration asset byte comparison     | All 9 SQL assets byte-identical to current 1.3 source                  |
| TypeScript AST diagnostic audit     | No explicit any keywords or ts-ignore/expect-error/nocheck suppression |
| `npm audit` / install audit         | Zero reported vulnerabilities after compatible updates                 |

Integration databases came only from freshly started PostgreSQL testcontainers; worker integration also started its own Redis container. No existing application database was accessed/migrated/reset. Tests were not skipped. Compiled API tests use actual emitted Nest metadata/Express wiring, validation, live sessions and source response schemas; storage operations use in-memory adapters and email uses the test adapter. The compiled worker test exercises PostgreSQL event intent → Redis queue → delivery → graceful shutdown without external providers.

## Behavioral evidence

- Verification, rotating refresh, reset and OTP challenges consume tokens once under concurrent attempts; reset revokes sessions; refresh replay revocation commits. Lockout, current-session and strict DTO cases pass.
- Workspace/project creation establishes memberships/defaults. Recipient-bound invitation acceptance deduplicates; role/offboarding/ownership authorization, stale revisions, disabled replay, concurrent handover/disable, late-write rollback, administrator/discovery/privacy/search cases pass.
- Task creation/assignment/checklist/dependency writes, audit/results/events and immutable scheduling runs are atomic. Invalid references roll back; identical concurrent creates deduplicate; changed retry content conflicts.
- Fileless submission and legitimate dual-role review pass. Concurrent conflicting decisions produce one winner. Current reportee authority, stale checks, immutable accepted attempts/evidence/review notes, reopen/ancestor decrease and branch counting once pass.
- Calendar/planning changes, dependency cycles and schedule restoration commit valid runs or preserve the previous successful pointer. Complete dependency graphs are not silently truncated by ordinary list pagination. Advisory warnings never disclose hidden predecessor identities.
- Specialist/reportee change-request authority, revision-round history, request approval leaving execution unchanged, concurrent decisions and reviewer/offboarding lock order pass.
- Document definition/file-version identity remains distinct. Evidence pins original definition/file versions; later revisions/tombstones do not rewrite it. Outsider/reference/concurrent revision/availability checks pass.
- Task submission JSON/multipart parsing, nested validation, references, branches/local dependencies, single final schedule run, retries, ambiguous upload compensation and late failure rollback pass.
- Source contracts are frozen for 14 compiled-flow response schemas covering task/list/workflow/history/documents/change requests. Matching all routes and retaining published schemas does not establish exhaustive runtime parity for every endpoint/filter/status/file path.

## Corrections found through runtime checks

The compiled workflow test exposed TypeORM UPDATE/DELETE RETURNING tuples; the shared query adapter now normalizes them and has a real-driver regression test. Response tests restored checklist history fields/nested evidence/notes and source task-list envelopes. PostgreSQL tests caught exact-date conversion and source dependency graph truncation. Review found a reviewer/offboarding lock-order hazard; targets now lock before the project with a deterministic concurrency regression. These were fixed before the final complete run.

## Readiness and remaining limits

Real S3/email credentials/configuration have not been copied or verified. Provider delivery, private storage policy and actual bucket operations, deployment/TLS/process supervision/backups/load/restore drills and optional OpenTelemetry tracing remain operational gaps, not claimed completed setup. See operational-readiness.md. No frontend/browser acceptance or populated existing-data migration was performed. A future populated adoption must verify historical request fingerprints/ledger mapping as described in migration-mapping.md; no legacy import feature was built.

No unresolved product ambiguity was used to add scope. New caller-controlled list limits/search/sort are documented; complete computation graphs keep their distinct fail-closed safety bounds. Relations disable eager loading/cascades. SQL constraints remain authoritative. The table/module map and manual API guide explain the concrete customization points.

## Source-safety incident

During parallel verification, one agent accidentally ran a build from the 1.3 directory. Its ignored build artifacts were regenerated. The 1.3 Git working tree remains clean; no tracked source changes, application database action, explicit service restart or deployment was performed. This breached the requested no-write boundary and was disclosed immediately. The ignored artifacts were not guessed/reset afterward. All subsequent builds and mutation commands were explicitly confined to the separate 1.4 staging directory and disposable test infrastructure.

The final target-directory clean-install/verification result is appended below after installation. No services were purchased or deployed.

## Final target installation

Installed into `/Users/mutanganaedgar/Downloads/Projects/archkalinga-backend-v1.4` after confirming the directory was still empty. Source/configuration example/tests/docs/lockfile were copied; dependencies were then installed there with a clean `npm ci` on Node 24.22.0 (460 dependencies; zero reported vulnerabilities). No real environment file was copied.

The final target passed typecheck, warning-free lint, build, all **72 unit tests**, API drift check and complete formatting check. Its own fresh-container complete integration/API/worker run then passed all **66 tests across 16 files in 45.56 seconds**. This independently verifies relocation, locked installation, emitted assets, native authentication dependency, compiled API wiring and compiled worker startup/shutdown. The earlier staging full run passed 66 tests in 74.22 seconds; the additional rich-text attribute compatibility regression brought unit coverage from 71 to 72 before the final target run.

Initialized a separate Git repository on `codex/backend-v1.4`; no commit/push was made. Verified `.env`, `node_modules` and `dist` are ignored, while `.env.example` is included. The real-provider and deployment gaps above remain pending. No running 1.4 service was left bound to an application port; verification used disposable infrastructure and shut it down.

## Local configuration follow-up — 27 October 2026

At the user's explicit request, copied the existing S3/email settings from 1.3 into an ignored mode-0600 `.env`, then copied the database and signing settings from 1.2. Database credentials/host/port are unchanged from 1.2; the selected database is separately `archkalinga_v14` on port 5432. Existing S3/email values were privately compared and preserved. No credential values or tokens were printed, and no credentials were regenerated.

Runtime and example configuration now use the 1.2 `SECRET_KEY` variable instead of `JWT_SECRET`. Existing 1.4 session/type/generation/issuer/audience protections remain; access lifetime stays 15 minutes. Local development accepts the existing non-empty 1.2 key; production retains a minimum of 32 characters. The compiled configuration and actual local sign/verify round trip passed, with a verified 900-second access token lifetime.

A read-only local connection attempt returned PostgreSQL 3D000: `archkalinga_v14` does not exist. No database creation, migration, application data change, provider email or bucket operation was performed. Configuration values are in place; database provisioning and provider verification remain pending. Current setup instructions are in configuration.md; earlier no-configuration notes above record the original handover state.

Typecheck, warning-free lint, build and all 74 unit tests passed after the variable/validation change. The full 66-case isolated integration/API/worker suite also passed with provider settings explicitly isolated (44.35 seconds). Integration configuration now supplies test-only email, signing and AWS settings plus a closed loopback storage endpoint by default so the newly configured real `.env` cannot enable provider operations during tests. The final default-command rerun (`npm run test:integration`, without shell provider overrides) passed all 66 tests across 16 files in 44.70 seconds. API-contract and full formatting checks also passed.

## Numeric identity, relations and default-excluded responses — 27 October 2026

Changed only 1.4 for this request. Read the actual REIMS base/user/role entity, DTO, service and serializer wiring as a reference; no REIMS, 1.3, frontend or existing application database was modified. Existing 1.4 uncommitted work and its environment configuration were retained.

Every one of the 41 entities now inherits generated integer `pkid` plus its unchanged unique public UUID `id`. Revision/timestamps remain feature-owned. Following composite references refined the final inventory to 117 stored relationship columns; they use numeric internal keys. The named relation owns writes; numeric readonly identifiers and UUID VirtualColumns map intentional reads without duplicate UUID foreign-key storage. Ordinary ORM relations target primary pkid, while reviewed SQL retains all composite tenant/ownership constraints. Public routes, DTOs, JWT/session identifiers, retry fingerprints, notification/storage references and immutable JSON keep UUIDs.

Services resolve authorized UUID entities with the same transaction manager and assign relations. Mutation criteria use explicit public-id objects or resolved internal predicates. Focused raw reads explicitly name 41 readonly UUID projections; their DML triggers reject writes. Canonical tables remain the only writable owners. No implicit join table, Active Record write, eager/cascade persistence or writable aggregate task progress was introduced.

Prepared migration 0010 performs ordered backfill, identity/PK/FK/composite/index/check/sequence/trigger conversion and readonly projections transactionally. The original nine SQL assets are byte-identical. Its populated fixture has rows in all 41 tables, including self/current-pointer cycles, invitations/sessions, accepted evidence, document versions, prior review rounds, calculation runs/results, receipts/audit/events/notifications. Before/after UUID projections and historical JSON compare unchanged. Tests prove generated later keys, foreign-tenant rejection, immutable identities/history, deferred guards and complete rollback after a late populated collision. `down` deliberately refuses destructive guessing; post-commit recovery requires the documented reviewed reverse mapping or backup.

**No migration was applied to existing application data.** Schema synchronization and startup migrations remain disabled. Code/schema rollout must be coordinated through the separately reviewed maintenance process. Existing-data compatibility is prepared/tested, not deployed or claimed proven against an uninspected real database.

Feature-local default-excluded serializers explicitly cover all selected JSON operations, plain/raw results, arrays and nested users. There are 141 reusable feature classes for 241 closed response shapes, with meaningful task/user/session/tree/board names, explicit exports and a genuinely shared UUID-only base. Unknown/internal/private fields default to exclusion; numeric/stringified internal public IDs fail closed. Intended auth tokens remain allowlisted. The actual ErrorFilter, HTTP mapper and SSE writer are wired; audit before/after/metadata/actor snapshots have explicit public vocabularies without rewriting old stored payloads. Rich text/document metadata/schedule snapshots remain deliberate public JSON slots; binary/SSE paths are documented exceptions.

The only selected contract-artifact correction removed an already unreachable dashboard response branch. Valid tree/board shapes and all 121 existing 1.4 routes remain. API route inventory compared the pre-change 1.4 snapshot: 121 retained before and after, zero added/missing. Compiled API tests now validate 18 frozen pre-change response schemas, including comments/create/list/edit and actual tree/board nested users as well as tasks/workflow/history/documents/change requests.

Verification: strict typecheck, warning-free lint, build, all **94 unit tests across 16 files**, API drift check and serializer generator drift check passed on Node 24.22.0. The full **73 PostgreSQL/integration/API/worker tests across 17 files** passed once before the final extra comment/view checks (57.83 seconds); the final complete rerun and formatting result are recorded below. The six populated migration tests are included in the full integration count. Worker/provider fixtures explicitly isolate credentials/endpoints, and no real provider operation occurred.

Runtime verification caught and fixed wrong same-target relation selection, unsupported virtual-column ordering and unhydrated post-save UUID fields. Comments now re-read before returning; UUID ordering remains explicit. Migration tests caught owner UUIDs that participate in pointer constraints and ensured they remain UUID identities. These are concrete corrected defects, not relaxed assertions or substituted source inspection.

Handoff: entity-dto-service-serializer-map.md; identity-relations-and-public-responses.md; serialization-navigation.md; key-conversion-inventory.json; numeric-identity-migration.md. Remaining limits are real dataset query/load benchmarking, real-data deployment/recovery rehearsal and existing provider/operational readiness gaps. No unresolved business-rule ambiguity required a public API or frontend change.

Final verification: the complete integration rerun passed **73 tests across 17 files in 52.93 seconds**, including the extended compiled HTTP assertions and all six populated migration cases. Full repository formatting also passed. The original nine SQL migration assets were rechecked byte-identical against the pre-change 1.4 snapshot. No migration was applied to existing application data.

## Relation-only entities and explicit response mapping — 27 October 2026

Applied only in backend 1.4, following the attached relation-centered convention. Read actual REIMS identity, User/Role relation, service resolution and serializer/interceptor code without modifying it. No 1.3, frontend, environment or existing application database changes.

Inventory: 117 mapped relationships across 40 relationship-owning entities, with 234 duplicate scalar declarations removed (numeric FK and UUID VirtualColumn). All 41 own pkid/id identities, 117 physical joins, nullable/deletion/target policies and existing SQL constraints remain. No @RelationId, alias getter, eager/cascade loading or alternate entity FK scalar was introduced. Notification.sourceEventId, ChecklistReviewNote.noteId and AuditEvent.resourceId remain justified non-FK scalar UUIDs; immutable JSON and public DTO/response identifiers remain boundary data.

Consumers use named relations with explicit identity/field selections, scoped nested criteria and the same transaction manager. Feature response/history mappers reconstruct established public UUID field names without dumping relations. Required loaded relations fail closed; nullable outputs retain null. Nullable join locks target base tables. Task creation/assignment/branch/dependency target identities are batched; inbox notifications/events and message attachments are batch-loaded with existing pagination/order/authorization retained. Existing history evidence/note queries remain as before.

The actual operation-ID registry/global default-excluded response mapper remains authoritative for all selected JSON shapes. New tests verify all computed TypeORM mappings without connecting, absence of scalar properties including inherited metadata, poisoned scalar shadows ignored, private/new/circular nested user fields excluded, cyclic authored JSON rejected, and notification relation authorization/pagination/nulls. Existing UUID contract and compiled HTTP checks will be rerun with the final shared build.

No new migration is needed. Existing prepared numeric migration 0010 remains unchanged and unapplied to existing application data. Original SQL 1–9 were rechecked byte-identical. Populated migration/rollback verification continues only in fresh disposable containers. Current handoff and full before/after example: relation-centered-refactor.md; complete mapping: relation-centered-entity-inventory.md. Final exact verification results follow below.

Final verification on Node 24.22.0: **101 unit tests across 18 files passed** (913 ms); **77 PostgreSQL/integration/API/worker tests across 18 files passed** (57.59 seconds). Strict typecheck, warning-free lint, build, formatting, API baseline check (121 retained operations) and serializer drift check (241 shapes / 141 classes) passed. The full integration rerun used the final compiled build after correcting document definition hydration and mapped ordering under joined pagination. The earlier concurrent full run exposed those document-list paths; both focused compiled checks and the final complete suite now pass. No tests were skipped in the final runs.

Remaining verification limits: real existing-data deployment/recovery rehearsal and production-sized query/load benchmarking were not performed; provider and operational readiness remain separately documented. No existing application data was migrated, reset or modified, and no deployment or provider operation occurred.

## TypeScript relative extension rewriting — 27 October 2026

Enabled `rewriteRelativeImportExtensions` under the existing strict NodeNext ESM configuration. The users/constants index now re-exports `.ts` source paths; the compiled index was checked and contains `.js` paths. Existing `.js` source specifiers remain supported.

Verification: typecheck and build passed; 101 unit/HTTP tests and 77 disposable PostgreSQL integration/API/worker tests passed. API contract check (121 operations) and serializer drift check (241 shapes / 141 serializers) passed. Changed configuration/index formatting passed. Lint exited successfully with an existing empty-file warning for src/users/constants/success.ts. Initial sandbox HTTP tests could not bind ports; the authorized rerun passed. No existing database or provider operations were performed.

## Automatic blank-line spacing — 27 October 2026

`npm run format` now runs Prettier followed by a TypeScript-parser-based spacing pass that adds blank lines after imports, between top-level declarations and between class methods/constructors/accessors. Consecutive imports stay grouped; comments and decorators stay with their declarations. `format:check` also checks this policy. The serializer generator uses the same spacing helper so generated output stays consistent. Applied spacing to 286 source/test/script files without changing business logic.

Verification: format/check, strict typecheck, build, API contract check and serializer drift check passed. All 101 unit/HTTP tests passed. Spacing smoke checks covered import grouping, comments/decorators, method separation and idempotence. Lint exited successfully with the existing empty success.ts warning. Final disposable integration test result follows.

Final integration verification: all 77 disposable PostgreSQL/integration/API/worker tests passed across 18 files (63.18 seconds). No existing application database, real provider or deployment operation occurred.

## Development startup command — 27 October 2026

Added `npm run start:dev` using Node watch mode and a small child-process runner. It compiles with the existing build tsconfig, copies runtime assets and starts the compiled API with `.env` loading. Source/configuration/environment/runner edits rebuild and restart; failed compilation prevents API startup. SIGINT/SIGTERM propagate to the active compiler/API child. No dependency or migration behavior changed. README includes usage and service prerequisites.

Verification: typecheck, build and runner syntax check passed. On Node 24.22.0, an isolated fake-compiler/API smoke test passed startup, source-change restart and child shutdown without database/provider access. Initial sandbox watching failed with EMFILE; the authorized filesystem-watch rerun passed. Lint exited successfully with the existing empty success.ts warning. Real API/database connectivity was not exercised for this command change; prior application-suite results remain recorded above.

## Standard Nest development startup — 27 October 2026

Replaced the custom development runner with `nest start --watch` and installed @nestjs/cli 12.0.11 (lockfile updated; npm audit reported zero vulnerabilities). Added nest-cli.json with the existing tsc build configuration and watched SQL/contract assets. Removed scripts/start-dev.mjs. Restored default Nest startup logging so module/route/bootstrap progress is visible. README now documents normal Nest watch usage and environment restart behavior. This supersedes the previous development-runner implementation.

Verified the real Nest CLI on Node 24.22.0 with a temporary harmless entry point: initial compilation/startup and source-edit incremental compilation/restart both passed with zero TypeScript errors. Verified runtime assets were copied, stopped the watcher and removed the probe. No real API/database/provider connection or migration was performed. Initial hidden probe filename was excluded by the source glob; the normal filename probe passed. Application suite results above predate this CLI/logging-only change.

## Nest extensionless bootstrap fix — 27 October 2026

Nest CLI launches `dist/main` without a `.js` suffix. The old direct-entry guard compared that path literally with the `main.js` module URL, skipped bootstrap and exited successfully. Resolve the launched file with Node's module resolver before comparing URLs, preserving safe imports of createApplication. Added compiled subprocess regressions for both extensionless/explicit-js startup and factory-only import; deliberately missing SECRET_KEY proves bootstrap runs before any connection can occur. Earlier harmless probe verified Nest watching but did not exercise this production entry guard.

Verification: all three new startup regressions passed on Node 24.22.0; unit/HTTP total 103 passed, 1 failed (existing email DTO now trims surrounding whitespace while users-dtos.spec.ts expects rejection). Left that separate DTO behavior untouched. Typecheck, build, API contract and serializer checks passed. Lint exited successfully with existing empty success.ts warning. No application database/provider startup or integration rerun was performed for this entry-point fix.

## Six-digit account verification — 28 October 2026

Changed signup/resend email verification and password recovery to cryptographically generated six-digit codes, matching the existing login OTP format. Verification/reset now require email plus the existing token string field, with deliberately updated selected/OpenAPI request contracts. Codes expire in 10 minutes, remain hashed/encrypted for storage/delivery, and are consumed atomically with history/session revocation. Email-scoped locked queries prevent cross-account selection when codes collide. Wrong-code failures commit the existing durable account attempt counter; five attempts invalidate both account codes and apply the existing account lockout. Session/JWT/CSRF and invitation formats remain unchanged. No schema or existing application database operation.

Verification: Node 24.22.0 typecheck, build, lint (existing empty success.ts and unused Req warnings), API check (121 operations), serializer generate/check (241 shapes / 141 classes) passed. The sandbox prevented local HTTP binding and Docker access; escalated tests ran successfully except the pre-existing whitespace-email DTO assertion: 105 passed, 1 failed. New code generation/DTO tests and all four compiled HTTP privacy tests passed. Disposable integration result follows.

Final disposable PostgreSQL/integration/API/worker run: **78 tests across 18 files passed** (57.21 seconds), including concurrent account-code consumption/reset session revocation, wrong-account rejection, expiry and durable five-attempt invalidation. Changed-file formatting and git diff whitespace checks passed. No real email/storage provider action, deployment or existing application database operation occurred.

## Task helper self-import fix — 29 October 2026

Removed the self-import introduced while replacing create-task.ts with TaskCreationService. Restored resolveMemberships and assertOpenParent from the reviewed HEAD implementation into independent query files, and updated all six consuming files to import those helpers directly. No database or provider operation was performed.

Verification: the reported circular-alias/helper-export diagnostics are gone. Lint completed with five existing users-area unused-import warnings. API check passed (121 operations). Typecheck/build remain blocked by the unfinished task-service conversion: production callers and integration tests still import the removed standalone createTask; users integration constructors also need their new dependency. Unit run: 98 passed, 8 failed (one users DTO assertion, three startup failures caused by missing createTask export, four HTTP tests blocked by sandbox listen EPERM). Serializer check reports 168 drifted allowlists; none regenerated. Integration/API database tests were not run while compilation is blocked. Checks ran on available Node 22.22.0, below the declared Node 24 runtime.

## Remove alternative checklist creation input — 29 October 2026

Removed ChecklistItemDto and checklistItems from CreateTaskDto, task request snapshots (service and extracted helper), writer conversion and ambiguity validation. Updated the compiled HTTP workflow fixture to use checklist/title and deliberately removed the obsolete request property from the selected baseline and generated/public OpenAPI contracts. Canonical checklist defaults and saved snapshot fields remain unchanged; no stored request results or existing database data were modified. Clients must now submit checklist rather than the removed alias.

Verification: no obsolete DTO/property/error references remain in production source, tests or API contracts. API export/check passed for 121 operations; lint completed with seven existing warnings. Typecheck/build still fail on the pre-existing missing standalone createTask export and users integration constructor arguments. Unit suite: 98 passed, 8 failed (existing users DTO assertion; startup failures from missing createTask; HTTP listen EPERM). Serializer check still reports 168 drifted files; no serializers regenerated because response schemas did not change. Disposable integration/API database tests remain unverified while compilation is blocked. Available runtime was Node 22.22.0 rather than required Node 24. No infrastructure calls or migrations performed.

## Checklist entity and storage rename — 29 October 2026

Renamed the mapped entity to Checklist and its file to checklists/entities/checklist.entity.ts. Updated all entity imports, relation target names, entity registration, current physical-table queries, UUID projection queries, active fixtures, current inventories and table documentation to checklists/checklists_uuid_rows. Public DTO/response fields, relation properties and foreign-key column names remain unchanged. Original migration assets 1–10 and the historical pre-0010 population fixture remain unchanged; the 0010 generator explicitly translates the current inventory name back to its historical name.

Added registered reversible migration RenameChecklists1800000000011. Transactional ALTER TABLE/VIEW preserves row identities and PostgreSQL dependencies; the reviewed workflow function's textual table references and TG_TABLE_NAME comparison are updated in both directions. Existing constraint/index/sequence labels are retained. No table is recreated, no UUID or payload rewritten, and schema synchronization remains disabled. Migrations were executed only in fresh testcontainers-created PostgreSQL databases, never against an existing application database.

Node 24.22.0 verification: populated rename/rollback/reapply and numeric-identity regression suites passed (9 tests); metadata passed (4 tests, 41 entities and 117 relations); foundation rerun passed (4 tests, 41 application tables plus metadata, 11 migrations, 41 read-only projections). API check passed for 121 operations. Lint completed with seven existing warnings; targeted formatting and diff whitespace checks passed. Original SQL assets have no Git diff.

Broad unit/HTTP privacy run: 102 passed, 4 failed (existing users DTO assertion and three startup failures from removed standalone createTask export); all four HTTP privacy tests passed with loopback access. Broad disposable integration run: 60 passed, 21 failed, including one expected-migration-count assertion subsequently corrected and verified by the foundation rerun. Remaining task/task-submission/API failures stem from unfinished task creation wiring, and eight users failures from missing password-hasher constructor dependencies. Typecheck/build remain blocked by those existing task exports and users test constructors. Serializer check still reports the previously existing 168-file drift; no response schema changes or bulk regeneration were introduced. Thus the storage rename and migration are verified, but full application readiness remains unverified until the independent provider refactors are completed.

## Readable decorator and property formatting — 29 October 2026

Updated the AST-based spacing pass to place property decorators on separate lines and insert blank lines between class properties. npm run format and format:check now use the same combined Prettier-plus-spacing pipeline, preventing Prettier's check from rejecting the intentionally expanded decorator layout. Existing src/test/scripts/docs and root JSON/TypeScript scope is retained; optional explicit file arguments support focused formatting. Serializer generation uses the same repository Prettier configuration and applies the spacing pass last. Applied the new formatting to create-task.dto.ts and the changed formatter scripts; other files are normalized on the next full npm run format.

Verified on Node 24.22.0: two formatter regression tests passed, including second-pass idempotence, unchanged emitted JavaScript, preservation of comments/string content/constructor parameter decorators and valid syntax. Focused npm run format followed by format:check passed with zero remaining changes. Lint completed with the seven previously recorded warnings; API-contract check passed. No business behavior, migration or database operation was changed or executed for this formatting work. Full application build/integration blockers from the independent provider refactors remain as recorded above.

## Wizard task creation consolidation — 1 November 2026

Removed the nested task creation directory. The wizard HTTP controller, submission DTOs, rules, upload interfaces, orchestration/helpers and response serializers now belong directly to tasks. `TaskSubmissionService` owns submission orchestration; `TasksService.createTask` adapts the existing simple input into that same workflow. Shared `TaskDetailsDto` and `TaskScheduleDto` own common validation. Transaction-scoped task persistence continues through `TaskCreationService`, with the formerly broken standalone callers restored through its shared entry point. At this consolidation stage, the existing wizard URL, operation identifiers, storage prefixes and persisted retry/event vocabulary were retained; the subsequent terminology update below supersedes those names. The simple endpoint retains its response shape, assignments, checklist order and schedule fields; it now uses submission orchestration and its final atomic schedule calculation. The selected wizard request contract deliberately accepts the same validated rich task description as simple creation. No frontend files were changed.

Verification: production build passed; lint passed with six existing warnings outside this consolidation. API check passed for 121 operations; serializer generation/check passed for 241 closed shapes under 12 features. Focused final disposable PostgreSQL/compiled HTTP run passed all 7 tests across task submissions, wizard HTTP and task HTTP contracts (12.71 seconds), including the new simple-adapter retry/assignment/checklist-order regression. Dedicated HTTP privacy plus submission DTO run passed all 6 tests. Testcontainers required sandbox escalation; only fresh disposable databases and memory provider adapters were used.

Full typecheck remains blocked by two pre-existing missing password-hasher constructor arguments in `test/users.integration.spec.ts:31–32`. The first full integration run passed 73 and failed 9: eight user-service tests hit the same missing dependency, and one task HTTP test ran against an earlier build; the rebuilt focused task HTTP reruns passed. Full unit run initially passed 101 with five failures: one user DTO assertion and four sandbox-denied HTTP listeners; the four HTTP privacy cases passed with local port access. The Node-test formatter file is also incorrectly collected as an empty Vitest suite. Final unit rerun evidence is appended below. No existing database migrations, real provider operations or deployment occurred.

Final complete unit rerun with local HTTP permission: **105 passed, one failed** (existing user DTO normalization/validation assertion); **19 test files passed, two failed**, the second failed file being the existing Node-test formatter suite collected by Vitest. The production build passed again; whole-project typecheck still reports only the two existing user-test constructor errors. `git diff --check` passed.

Final adapter rerun after preserving ambiguous-assignee rejection passed all **5 submission integration tests** (3.66 seconds). Focused tasks formatting/check passed with zero remaining changes, and serializer/API checks and lint were rerun successfully (same six existing lint warnings).

## Business terminology for task creation — 1 November 2026

Renamed task creation vocabulary throughout production source, tests/filenames, generated serializers, selected API contracts, configuration examples, route audits and documentation to task submission. File inputs are `TaskSubmissionFile` and `UploadedTaskFile`; limits use `TaskSubmissionLimits`/`taskSubmissionLimits`. The wizard now uses `/projects/:projectId/task-submissions`, `TaskCreationController_createTask` and `TaskSubmissionInput`. New events/retry identifiers/error codes/object prefixes use the same terminology. Cleanup recovery is storage-specific (`STORAGE_CLEANUP_DIRECTORY`, `.data/storage-cleanup`). See configuration.md for coordinated client/configuration adoption and populated retry compatibility requirements. Existing stored snapshots and object references were not rewritten. Required npm manifest filenames and third-party dependency conventions remain unchanged. Original SQL migration assets remain untouched. Cleared obsolete generated build output and rebuilt it to remove stale emitted filenames. No frontend, existing application database, provider or deployment operation occurred.

Verification: clean production build passed; API check passed for 121 operations; serializer generation/check passed for 241 shapes across 12 features; focused formatting/check and diff whitespace checks passed. Lint passed with the same six existing warnings. Renamed DTO/HTTP privacy tests passed **6/6**; disposable PostgreSQL/compiled HTTP submission and task contract tests passed **7/7** (10.26 seconds), covering the renamed route, event rollback/compensation, retries, branching and simple creation adapter. Whole-project typecheck still reports only the two pre-existing password-hasher constructor errors in users integration tests. Repository source/documentation search has no remaining obsolete task creation terminology; the only remaining source/documentation occurrence of the dependency term is the intentional npm manifest filename reference in practice.md.

## Checklist files share the task module — 1 November 2026

Moved all checklist controllers, services, DTOs, entities, interfaces, queries, workflows and serializers directly into the matching shared `src/tasks` folders. Merged entity exports and generated serializer registrations; `TasksModule` now registers ChecklistsController and ChecklistsService. Removed ChecklistsModule and the entire `src/checklists` directory. Updated relative imports, entity registration, tests, serializer-generator ownership and current navigation/route inventories. Removed obsolete generated `dist/checklists` output. Public routes, operation identifiers, response schemas, database mappings, migrations and transaction behavior are unchanged. Existing unrelated working-tree changes were preserved.

Verification on Node 24.22.0: production build passed; lint passed with six existing warnings; API check passed for 121 operations; serializer generation/check passed for 241 closed shapes / 134 explicit classes across 11 features. Focused formatting passed; git diff whitespace check passed. Full unit/compiled HTTP run with loopback access: 105 passed, one failed (existing users DTO assertion); 19 files passed, two failed, including the existing Node-test formatter file collected as an empty Vitest suite. All four compiled HTTP privacy tests passed. Full disposable testcontainers PostgreSQL/integration/API/worker run: 74 passed, eight failed, across 19 files (55.43 seconds); all eight failures are existing users integration constructors missing their password-hasher dependency. Whole-project typecheck reports only those two existing constructor argument errors at test/users.integration.spec.ts:31–32. Initial sandbox-only runs could not bind HTTP listeners or access Docker; the results above are the reruns with the required local access. No existing application database, real provider, deployment or frontend operation occurred.

## Scheduling belongs to tasks — 1 November 2026

Moved all scheduling controllers, services, DTOs, entities, interfaces, queries, pure rules/tests and serializers directly into the existing tasks folders. Removed the scheduling directory and SchedulingModule; TasksModule now registers both scheduling controllers and services. Updated relative imports, entity/interface exports, serializer ownership generation, route audits, README, selected requirements, implementation plan and documentation navigation/maps. Scheduling is task functionality, with no scheduling subfolder or independent business module. Preserved the 121 API operations, response policies, UUID identities, database tables/migrations, transaction boundaries and calculation behavior. Existing unrelated working-tree changes were retained.

Verification: production build passed; API export/check passed for 121 operations; serializer generation/check passed for 241 closed shapes using 134 explicit serializers across 10 features. Lint passed with the same six existing warnings; diff whitespace check passed. Full disposable testcontainers PostgreSQL/API suite: **74 passed, 8 failed**, across **18 passed files and one failed users file** (58.64 seconds). All five scheduling integration cases passed, as did task/compiled HTTP contract coverage; the eight failures are the previously recorded missing password-hasher dependency in users tests. Full unit run: **101 passed, 5 failed**, with four failures caused by sandbox-denied HTTP listeners; the authorized HTTP privacy rerun passed **4/4**. Remaining unit failures are the existing users DTO assertion and Node-test formatter file collected as an empty Vitest suite. Typecheck still reports only the two existing missing users-test constructor arguments. No migration was applied to an existing application database, and no provider or deployment operations occurred.

## Task views and comments in shared tasks folders — 1 November 2026

Removed `src/tasks/collaboration` and moved its functionality directly into the existing tasks folders. `TaskCommentsController`/`TaskCommentsService` own comment operations; `TaskViewsController`/`TaskViewsService` own views, search, dependencies and activity. Split DTOs into task-page, task-view, task-search and task-comment files. Separate read-task-views, read-task-tree, read-checklist-board, filter-task-views, search-tasks, read-task-dependencies and read-task-activity query files name their responsibilities. Merged generated serializers into tasks and removed collaboration from generated filenames/class names. Renamed the integration file to task-views-and-comments. Updated requirements, plan, README, code organization, serialization navigation, API route audit/coverage and ownership documentation. Existing CollaborationController_* operation IDs remain compatibility identifiers; public URLs, schemas, authorization, transaction/lock behavior and database assets are preserved.

Verification: build passed; lint passed with the same six existing warnings. API export/check passed for 121 operations; serializer generation/check passed for 241 closed shapes using 131 serializers across nine features. HTTP privacy rerun passed **4/4** with local listener permission. Full disposable testcontainers PostgreSQL/API run: **74 passed, 8 failed**, **18 files passed, one users file failed** (58.27 seconds); task views/comments and compiled task HTTP contract coverage passed. The eight failures are the known users-test password-hasher dependency errors. Whole-project typecheck still reports only the two known users-test constructor errors. Full unit run: **101 passed, 5 failed** before the four sandbox-denied HTTP cases passed on rerun; remaining failures are the existing users DTO assertion and empty Vitest collection of the Node-test formatter suite. Focused formatting/check and diff whitespace checks passed. No existing application database, provider or deployment operations occurred.

## Remaining repository ownership consolidation — 1 November 2026

Reviewed every remaining source module and nested folder. Moved user password hashing, token cryptography, account-code checks and security-email intent into users/services; session cookie/CSRF helpers into users/controllers. Moved task persistence/recalculation adapters into tasks/services and pure task-request normalization into tasks/rules. Removed the superseded task operations barrel and empty helpers barrel, along with users/security, users/http, users/operations, tasks/operations and tasks/helpers folders. Feature audit-field allowlists now belong directly to their respective serializers folders; activity retains shared snapshot/storage and aggregate vocabulary. Moved health checks to common/http and its generated response allowlist into common/serializers; removed the standalone health and activity/fields folders. Updated source/test imports, provider registration paths, serializer generation ownership, route navigation/audits, requirements, implementation plan, README and documentation references. The organization review records why workspaces/projects/notifications and database/configuration/storage/activity/retry/delivery foundations remain separate. Retained all public operation IDs/routes, transaction/authorization/crypto/cookie behavior and database assets. Preserved unrelated working-tree changes.

Verification: production build passed; API export/check passed for all **121 operations**; serializer generation/check passed for **241 closed shapes**, **131 serializers**, **eight ownership groups**. Lint passed with **five existing users warnings**; removal of the empty helper barrel eliminated its warning. Focused formatting/check and diff whitespace checks passed. HTTP privacy rerun passed **4/4** with local listener permission. Full testcontainers-created disposable PostgreSQL/Redis integration/API run: **74 passed, 8 failed**, **18 files passed, one users file failed** (61.94 seconds). Compiled health/API, task/comment/schedule, audit/history, retry/rollback/concurrency and worker checks passed; the eight failures remain the known missing users-test password-hasher dependency. Whole-project typecheck still reports only the two existing users-test constructor-argument errors. Full unit run: **101 passed, 5 failed** in the sandbox, with four HTTP listener failures passing on authorized rerun; the remaining users DTO assertion and Node-test formatter suite collected as an empty Vitest file are unchanged. No existing application database, real provider or deployment operations occurred.

## Shared storage under common — 1 November 2026

Moved storage.ts and compensate-upload.ts from src/file-storage into src/common/storage. Updated all production/test imports, the compiled HTTP fixture's dynamic storage import, internal configuration/database paths and current documentation. Removed stale dist/file-storage output and rebuilt. S3 operations, transaction locks, live-reference checks, cleanup delivery intent and local recovery behavior are unchanged. Existing unrelated work was preserved; no existing application database, real provider, bucket or deployment operation occurred.

Node 24.22.0 verification: build, lint (five existing users warnings), API check (121 operations), serializer check (241 shapes / 131 explicit serializers across eight features), focused changed-code formatting and git diff whitespace checks passed. Full unit/compiled HTTP run: 105 passed, one existing users DTO assertion failed; the existing Node-test formatter file also fails Vitest suite collection (19 files passed, two failed). All four HTTP privacy cases passed. Full disposable testcontainers PostgreSQL/integration/API/worker suite: 74 passed, eight failed across 19 files (57.50 seconds); all eight failures are existing users integration missing password-hasher dependencies. Whole-project typecheck remains blocked only by the corresponding two constructor argument errors at test/users.integration.spec.ts:31–32. No storage relocation failure was observed.

## Shared background jobs — 1 November 2026

Moved asynchronous email/notification/file-cleanup infrastructure into `src/common/background-jobs`. Renamed the entity to `BackgroundJob`, the pending row interface to `PendingBackgroundJob`, queue to `BackgroundJobQueue`, failure type to `BackgroundJobFailure` and entry points to `processBackgroundJob`, `executeBackgroundJob` and `enqueueDueBackgroundJobs`. Queue/heartbeat/processor/executor filenames describe their responsibilities. Updated all source/test imports, entity registration, model inventories and documentation. Integration suites are now `test/background-jobs.integration.spec.ts` and `test/background-worker.integration.spec.ts`. Removed stale compiled output and rebuilt.

Preserved physical `event_deliveries` table/projection names and all SQL migration assets, exactly 41 mapped application entities, persisted job payload/status/error vocabulary and Redis queue/heartbeat keys. This is an organization/type naming change, with no database migration, Redis mutation, provider test or deployment.

Verification: production build passed; focused formatting/check and `git diff --check` passed; lint passed with the five existing users warnings. API check passed for 121 operations; serializer check passed for 241 closed shapes/131 serializers across eight feature owners. Disposable PostgreSQL/Redis integration passed **15 tests across four files in 13.63 seconds**, covering concurrent background job delivery, retry/parking, compiled worker startup/queue processing/shutdown, membership email jobs and foundation/entity registration. Full unit/HTTP privacy run passed **105 tests**, with the same existing user DTO assertion failure and Node-test formatter file collected as an empty Vitest suite (19 files passed/two failed). Full typecheck still reports only the two existing users integration test password-hasher constructor errors. No obsolete infrastructure paths or renamed TypeScript symbols remain in source/tests/documentation.

## Modular monolith verification repairs — 1 November 2026

Retained the modular monolith and recorded that architecture decision in the implementation plan. Preserved existing unrelated working-tree changes. User integration fixtures now inject the real ArgonPasswordHasher into AccountService and SessionService, matching their production constructor dependencies. The user DTO regression now verifies whitespace/case normalization and rejection of a genuinely malformed email, rather than expecting normalized whitespace to fail. The npm test command excludes Node-runner formatter tests from Vitest and runs them afterward with node --test. Removed five unused users imports left by the password-hasher/controller refactors; no production behavior or public API changed.

Verified on Node 24.22.0: typecheck, production build and lint passed with no diagnostics or warnings. npm test passed all 106 unit/compiled HTTP tests across 20 files, including all four privacy tests, followed by both Node formatter tests. Full testcontainers-created disposable PostgreSQL/Redis integration/API/worker suite passed all 82 tests across 19 files in 66.17 seconds, including the eight formerly failing users cases and existing permission, retry, rollback and concurrency coverage. API check passed for 121 operations; serializer generation/check passed for 241 closed shapes and 131 explicit serializers across eight owners. Focused formatting/check and git diff --check passed. HTTP tests and Docker-backed tests ran with local sandbox access. No existing application database, real provider, bucket, frontend or deployment operation occurred. These results supersede the previously recorded typecheck/users DTO/formatter collection/users integration failures; real provider and deployment readiness remain outside this verification.

## Shared request deduplication — 1 November 2026

Moved saved request results, request hashing, scope interfaces and the mapped entity into `src/common/request-deduplication`; updated all source/test imports, entity registration and documentation links. Extracted `assertRevision` into `src/common/concurrency/assert-revision.ts` and updated every caller, including mixed imports that also read/write saved results. Removed the former directory and stale compiled output, then rebuilt.

Preserved request hashing, input/result snapshots, scopes, operation names, idempotency keys, current authorization checks and transaction managers. `SavedRequestResult` still maps `saved_request_results`, and public DTO/response fields are unchanged. All original SQL migration assets are unchanged; no existing application database, external provider or deployment operation occurred.

Build, strict typecheck, warning-free lint, API-contract check (121 operations), serializer check (241 shapes/131 serializers across eight feature owners), focused formatting and `git diff --check` passed. The complete unit/HTTP privacy suite passed **106 tests across 20 files** (2.45 seconds); the two formatter tests also passed under their Node runner. Full disposable PostgreSQL/Redis integration verification is recorded below.

Final full integration/API/worker run passed **82 tests across 19 files in 59.80 seconds**, using only fresh disposable PostgreSQL/Redis testcontainers. This includes concurrent duplicate requests, changed-input conflicts, current authorization on replay, stale revisions, rollback, migration fixtures, compiled HTTP privacy/contracts and worker behavior. No verification gaps remain for the relocation; operational/provider readiness limitations documented elsewhere are unchanged.

## Swagger aligned with current controller and DTO contracts — 1 November 2026

Confirmed that the running API loaded a checked-in Swagger document while the export script refreshed only selected query constraints. It did not rebuild request bodies, nested/inherited DTO validation or controller grouping, and its check compared only the documentation copy. Swagger could therefore appear current to api:check while retaining old input descriptions or a stale served copy.

Added focused request-schema and controller-contract generation helpers. The exporter now derives body/query/path definitions, inherited validators and defaults, nested DTO arrays, aliases, nullable required fields, mapped partial updates, current feature groups, summaries and bearer/cookie authentication from the source. Task submission JSON and multipart payloads share their validated DTO schema; change-request multipart input uses its message DTO. Both checked-in Swagger documents are regenerated and checked. The build exports Swagger before compilation/asset copying, and development startup exports it before launching the watcher. An existing running API still requires a reload to replace its startup document; editing DTOs during an active watch session requires api:export as documented in swagger-maintenance.md.

Retained all 121 public operation IDs and reviewed response schemas used by default-excluded serialization. Compared exported operations to the reviewed baseline: zero response definitions changed. Regenerated serializer artifacts/checks confirm the same 241 closed shapes/131 classes/eight feature owners. No entities, business writes, migrations, existing application databases, real provider operations or deployments were changed.

Verified on Node 24.22.0: production build, strict typecheck, warning-free lint, API check for both artifacts, serializers:generate/check, focused formatting and git diff whitespace checks passed. The full unit/HTTP privacy suite passed **106 tests across 20 files** (2.00 seconds); the Node runner passed **seven tests**, including five new request-schema regressions. The complete disposable PostgreSQL/Redis integration/API/worker suite passed **84 tests across 20 files in 62.10 seconds**, including two new compiled Swagger/HTTP tests. Those tests read the actual /api/docs-json endpoint, compare the complete served document with the exported file, inspect inherited/signup/wizard/query/authentication inputs and exercise validation through HTTP. The repository-wide format:check still reports 24 files outside this Swagger change; the changed Swagger scripts, test and documentation pass their focused formatting check. No browser UI acceptance against an existing application instance was performed.

## Wizard submission as the only public task creation input — 1 November 2026

Removed `TasksService.createTask`, `TaskSubmissionService.createSimpleTask` and the simple `POST /projects/:projectId/tasks` endpoint. Removed the optional alternate task input and schedule-preservation bypass from submission orchestration/record helpers. Only the complete `TaskSubmissionDto` accepted by `/task-submissions` supplies task creation input to `createSubmissionTask`.

Removed the duplicate injectable `TaskCreationService`, its manual-construction wrapper, unused writer/recalculator injection tokens/providers and the obsolete public `CreateTaskDto`. Its authorization, request-result, audit and record-write behavior now lives in the internal transaction-scoped `writeSubmissionTask` helper called by the canonical submission coordinator. `TaskRecordInput` is an internal interface, not an HTTP DTO or endpoint. Request normalization reuses the focused rule helper. Existing branch permissions, sorted identity locks, current authorization on replay, single final scheduling run, atomic history/results/delivery and upload compensation remain intact. No database schema/migration, existing stored request results, provider operation, frontend or deployment was changed.

Deliberately removed the obsolete public operation/response policy from the selected contract and route audit, regenerated Swagger and serializers, and updated current navigation. There are now **120 public operations and 234 closed response shapes**, mapped by the same 131 explicit serializers across eight feature owners. Existing task detail and wizard current-task response fields remain unchanged. Compiled workflow tests now create/replay through the wizard and inspect its current-task envelope. Added an HTTP regression that the removed simple route returns 404. Historical source-response fixtures remain review references, not exposed operations.

Verified on Node 24.22.0: clean production build, strict typecheck, warning-free lint, API-contract checks, serializers:generate/check and whitespace checks passed. The complete unit/HTTP privacy suite passed **106 tests across 20 files** (2.04 seconds); all **seven Node-runner tests** passed. The full disposable PostgreSQL/Redis integration/API/worker suite passed **84 tests across 20 files in 62.74 seconds**, including wizard JSON/multipart creation, removed-route rejection, concurrent retry, late rollback/compensation, branch/workflow/history/privacy contracts and compiled Swagger. No application database was accessed or migrated.

Final repository-wide format:check reports **19 files outside this change** that still need formatting. The modified task creation code/tests/contracts and documentation were formatted; no broader formatting rewrite was performed.

## Task services grouped by responsibility — 1 November 2026

Moved 27 task service/helper files into seven groups under `src/tasks/services`: `creation`, `scheduling`, `checklists`, `structure`, `updates`, `comments` and `views`. Kept `tasks.service.ts` at the root as the existing-task facade. Updated static and dynamic source/test imports, controller/provider wiring, service references and documentation. Added task-services.md with the responsibility map. These are service-only groups; no new controllers, DTO hierarchies, forwarding files, modules or public creation paths were introduced.

Removed stale emitted output and rebuilt so the compiled services tree has the same organization. Preserved wizard-only creation, all 120 public operations, input/response schemas, default-excluded policies, transaction managers, request fingerprints, permissions, sorted locking, domain history and all 41 entity/database mappings. Original SQL migration assets, existing application databases, real providers, frontend and deployment were untouched.

Verified on Node 24.22.0: clean build, strict typecheck, warning-free lint, API checks (120 operations), serializer check (234 shapes/131 explicit classes/eight owners), focused formatting and git diff whitespace checks passed. The complete unit/HTTP privacy suite passed **106 tests across 20 files** (2.05 seconds); all **seven Node-runner tests** passed. The full disposable PostgreSQL/Redis integration/API/worker suite passed **84 tests across 20 files in 65.42 seconds**, including dynamic task helper imports, compiled Swagger/workflows, wizard creation/retired-route rejection, retries, permissions, rollback and concurrency. The repository-wide formatting check still flags the same **19 files outside this organization change**; no broad formatting rewrite was performed.

## Task controllers, DTOs, queries and serializers grouped by responsibility — 1 November 2026

Moved 107 files across the task controller, DTO, query and serializer layers into responsibility subfolders. Controllers/DTOs/queries/serializers now use creation, tasks, updates, scheduling, checklists, structure, comments and views where appropriate. Reused DTO validation helpers and task access/entity/membership queries live in task-local shared folders; shared user/audit serializers also have their own shared group. The task response and its nested fields remain together in the tasks serializer group. Root serializer index/registry remain stable entry points. See task-services.md for the updated layer map.

Updated static/dynamic imports, controller/provider registration, external consumers, tests and current documentation/inventory paths. Added task-serializer-path.mjs and updated serializer generation to calculate destination/import/export paths for the grouped layout. Regeneration preserves the folders rather than recreating flat serializers. No forwarding aliases or nested feature modules were added. Cleaned stale emitted files and rebuilt; only the intentional serializer registry/index remain at the compiled serializer root.

Preserved all 120 public operations, validated request fields, 234 reviewed response shapes/131 serializer classes/eight feature owners, transaction managers, authorization/replay/rollback rules, query behavior and all 41 database mappings. No SQL migration assets, application database, stored request/history snapshots, frontend, provider operations or deployment were changed.

Verified on Node 24.22.0: clean production build, strict typecheck, warning-free lint, serializer generation/check, API-contract checks, focused formatting and whitespace checks passed. Full unit/HTTP privacy run passed **106 tests across 20 files** (2.82 seconds); all **seven Node-runner tests** passed. Full disposable PostgreSQL/Redis integration/API/worker run passed **84 tests across 20 files in 175.04 seconds**, including emitted Nest wiring, grouped DTO metadata/Swagger, actual serializer privacy, task views/comments, wizard/workflow/branching, authorization, retries and real database concurrency. Four import/navigation formatting adjustments found by the broad check were normalized. The same 19 unrelated repository files still need formatting; no broader rewrite was performed.

## Fifteen task capability providers and fifteen readability helpers — 1 November 2026

Reviewed the task service layer and introduced exactly **15 custom Nest value providers**, registered explicitly in task-providers.ts and consumed through constructor injection by the existing service facades. Each provider has one named typed interface in interfaces/providers; provider files stay grouped by task responsibility. Capabilities cover reads, member locks, updates, complete wizard submissions, structure, reopening, branching, checklist edits/reviews/actions, comments, views, schedule inputs/calculation/planning. They bind existing transaction-scoped operations rather than creating forwarding classes, fallback constructors, a service locator or another public creation path. See task-providers-and-helpers.md for the complete list.

Added exactly **15 helper files** to separate creation validation/activity, shared locking/transactions, replay parsing, update vocabulary/membership selection and schedule revision/response mapping. Removed duplicated comment/view transaction wrappers; unified actor/project lock sequences and multi-identity ordering; shared saved task/comment ID validation, dependency normalization, active classification checks and schedule revision reads. Classification actions retain their original error behavior. Internal dependency aliases retain their existing FF defaults and explicit input precedence. Existing ledger/event names and fingerprint payloads are unchanged. The task writer orchestration is reduced from **242 to 121 lines**; rule helpers, database capability bindings and transaction coordination now have explicit separate responsibilities.

Kept the two existing lock protocols distinct rather than silently changing concurrency policy. Providers receive the same caller EntityManager for all participating queries/writes; current authorization before saved-result lookup, domain/history/result/delivery atomicity, immutable accepted work, branch counting, wizard-only creation and response privacy remain intact. No routes, DTO contracts, database entities/table count, SQL assets, stored history/request results, provider credentials/operations, frontend or deployments changed.

Verification on Node 24.22.0: production build, strict typecheck, warning-free lint, API-contract checks (120 operations), serializer checks (234 closed shapes/131 classes/eight owners), focused formatting and whitespace checks passed. Complete unit/HTTP privacy run passed **112 tests across 21 files in 2.61 seconds**, including six new helper behavior regressions; all **seven Node-runner tests** passed. Complete disposable PostgreSQL/Redis integration/API/worker run passed **87 tests across 21 files in 65.58 seconds**. Three new provider tests prove fifteen distinct registrations, actual token overrides, the same active transaction manager for locking/writing/response reads, and rollback of task/history/saved-result/delivery effects on a late injected writer failure. All existing workflow, permission, retry, branch, concurrency, compiled Swagger and privacy tests also passed. Broad formatting still flags the same **19 unrelated files**; no broad formatting rewrite was performed.

## Task API frontend-readiness review — 1 November 2026

Reviewed 38 task-module API operations and traced their DTOs, providers/services, workflow rules, query/visibility behavior and serializer policies. Applied the engineering code-review workflow. Production behavior was not changed: this request was an integration-readiness review, including business-policy contradictions that should be resolved explicitly before implementation.

Confirmed five findings with additional compiled HTTP probes against one fresh disposable PostgreSQL container: **P1** task/checklist dependency deletion returns 500 because its SELECT references date columns absent from dependency rows; **P2** a valid 108,798-byte wizard request returns 413 as JSON but 201 as multipart due to the default 100 KiB JSON parser versus the wizard's 2 MiB bound; **P2** wizard branching rejects empty child work while the standalone branch endpoint creates it; **P2** task status filtering counts a deleted checklist item while the board excludes it; **P2** wizard DTOs accept fractional duration/lag values that the integer-only scheduling engine rejects with INVALID_DURATION/INVALID_DEPENDENCY. Fractional creation does not succeed; an initial expectation that it would was corrected by execution, and no restore-state defect is claimed for that unaccepted state.

All five final observational probe cases reproduced their expected defects in 5.08 seconds; these were defect confirmations, not acceptance passes. The temporary probe suite was removed to avoid adding tests that bless incorrect behavior. Retained the safe status/size summary in task-api-readiness-evidence.json and full findings, source locations, fix recommendations, dimension assessments and frontend revision/envelope/idempotency notes in task-api-readiness-review.md. No tokens, credentials or provider contents were copied to the report.

Current baseline checks remain green on Node 24.22.0: build, typecheck, warning-free lint, API check (120 total operations), serializer check (234 shapes/131 classes/eight owners), **112 unit/HTTP privacy tests** plus **seven Node-runner tests**, and **87 integration/API/worker tests across 21 files in 68.09 seconds**. This green suite does not establish coverage for the five newly reproduced edge cases. No existing application database, frontend, provider, migration or deployment was touched. Readiness verdict: do not freeze the frontend contract until these findings are fixed and covered by regressions asserting the desired outcomes.

## Task API readiness findings resolved — 1 November 2026

Resolved all five confirmed findings from the task API review. Dependency deletion now reads actual dependency projection fields; both task and checklist DELETE operations succeed and replay saved results. Explicit route-scoped JSON parsers align wizard JSON with the configured submission bound (2 MiB by default), retain the existing change-request base64 upload allowance and keep ordinary JSON endpoints at 100 KiB. A shared pure branch rule plus the standalone DTO require executable child checklist work. Task list/tree status ownership queries exclude soft-deleted checklist rows, consistent with the board. Wizard duration and lag DTOs, early domain validation and the graph share integer-day constraints; negative integer lags remain accepted. Updated reviewed request constraints and regenerated both Swagger artifacts without adding endpoints or response fields.

Added 11 compiled HTTP regression tests covering both dependency kinds, replay, late delivery failure rollback and retry, JSON/multipart parity above 100 KiB, wizard and ordinary endpoint size bounds, invalid branch side-effect prevention and valid replay, active-only list/tree/board filtering, and four fractional scheduling inputs rejected before file staging. Added five unit regressions for fractional DTO/domain rejection and accepted integer durations/negative lags. Historical audit failure evidence is preserved and clearly distinguished from the resolution in task-api-readiness-review.md; corrected the original search-filter scope (search does not accept statusId).

Verified on Node 24.22.0: build, strict typecheck, lint, serializer generation/check (234 closed shapes, 131 serializers, eight owners), API contract check (120 operations) and focused formatting passed. Full unit/privacy suite passed **117 tests across 21 files**, plus **seven Node-runner tests**. Complete fresh testcontainers PostgreSQL/Redis integration/API/worker suite passed **98 tests across 22 files in 76.75 seconds**. No existing application database, migration, frontend or real storage/email provider was modified. Previously recorded broad formatting debt remains outside this scoped change; focused changed files are clean. These checks resolve the five audited blockers, rather than proving every possible frontend workflow.

## Frontend API integration contract — 1 November 2026

Published docs/frontend-api-contract.md as the frontend handoff guide and linked it from README.md. It documents connection conventions, bearer/HttpOnly refresh-cookie/CSRF/OTP flows, UUID boundaries, request versus response type differences, canonical wizard creation and multipart file mapping, limits, branch/checklist workflows, revision ownership, keyed versus unkeyed retries, response/cache projections, schedule DELETE bodies, document/download/notification boundaries and error recovery. Includes a frontend acceptance checklist and links to exact reviewed wire schemas instead of maintaining a second handwritten response model.

Added scripts/generate-frontend-api-reference.mjs and its generated docs/frontend-api-endpoints.md: all 120 OpenAPI operations are indexed by feature with method/path, stable operation ID, authentication, query names, request media/schema and successful status/media/schema. The --check mode detects drift from the checked-in OpenAPI document; generation uses repository Markdown formatting. Added implementation-plan step 29.

Documentation verification passed: current API contract check (120 operations), serializer check (234 closed response shapes/131 serializers/eight owners), generated reference staleness check, generator syntax check, focused formatting and local documentation link resolution. The full JSON wizard example passed actual compiled TaskSubmissionDto validation with whitelist and unknown-field rejection. No production behavior or frontend files were changed, no provider calls or database operations were run, and the full behavioral suite was not rerun for this documentation-only change; the prior 117 unit/privacy + seven script + 98 integration test results remain attributed to the preceding readiness fixes.

## Frontend browser integration follow-through — 1 November 2026

The user explicitly authorized local database migrations (and subsequently a reset if needed). Inspected the running v1.4 database: migrations 1–10 were already applied; ran `npm run migration:run` to apply `RenameChecklists1800000000011`. No tables were dropped or fixtures substituted for existing application data.

Live frontend testing exposed a lock-order cycle between task reads and document/notification operations. Task list/detail and view/comment transactions now use the shared identity-before-project helper; document actor locking uses the same identity lock. A disposable PostgreSQL regression holds the actor lock while a concurrent task read starts and verifies the original transaction can acquire the project lock without a deadlock. PostgreSQL `40P01` maps to `503 DATABASE_BUSY` without exposing driver details.

The document upload operation lacked a request body in OpenAPI. The contract exporter now publishes its required multipart binary `file` field, with a script regression. Regenerated both Swagger artifacts and the frontend reference. Corrected the prose revision table: schedule item overrides/restores use the target item revision, while dependency/calendar/recalculation operations use project schedule input revision.

Verification: backend typecheck, lint and build passed; 118 unit tests, eight script tests and 99 disposable PostgreSQL/Redis integration/API/worker tests passed in the integration follow-through (final full rerun recorded by the frontend report). Live browser tests used a separate named verification project, including JSON/multipart creation, branching, uploaded document byte comparison, accepted evidence history, change-request workflow and scheduling. See the sibling frontend's `docs/e2e-verification.md` for exact scope and screenshots. No account passwords, two-factor settings or existing project work were reset.

## Task logical consistency review — 3 November 2026

Reviewed current task creation/branching, deleted-work guards, derived progress, workflow permissions/placement, scheduling revision/authority, query projections/ordering and retry boundaries at commit 5d3c4b1. Applied the engineering code-review skill. Confirmed four P2 issues: deleted checklist sources can branch through standalone and wizard routes; placement rewrites sibling ranks without changing their optimistic revision so a stale rank PATCH succeeds; a limited task creator/owning reportee can add a dependency but cannot delete it because only deletion requires schedule-admin authority; board sortBy/sortOrder are accepted but discarded before card pagination. Recorded exact source locations, HTTP reproduction steps, proposed policy/fix choices and review-dimension assessments in task-logic-review.md, with a credential-free summary in task-logic-review-evidence.json. Also noted documentation references to a nonexistent scheduling preview API. The current guide correctly distinguishes scheduling item revisions from project input revisions; the control probe established that this is intentional, not another finding.

Five final observational HTTP probes passed on a newly created testcontainers PostgreSQL database in 5.01 seconds (four defect confirmations plus one revision control). Both deleted-source branch routes were checked. Storage was mocked and no provider was contacted. The initial probe run had a fixture-only duplicate session refresh-hash error; assigning a unique fixture hash resolved it before the final run. Removed the temporary suite rather than retaining tests that bless defective behavior; retained safe reproductions in the review. Production code, frontend, migration assets and existing databases were unchanged.

Current Node 24.22.0 verification passed: build, strict typecheck, lint, API check (120 operations), serializer check (234 shapes/131 serializers/eight owners), frontend-reference staleness check, focused documentation formatting and git diff whitespace checks. Full unit/privacy suite passed **118 tests across 21 files in 2.08 seconds**, plus **eight Node-runner tests**. Full disposable PostgreSQL/Redis integration/API/worker suite passed **99 tests across 22 files in 67.52 seconds**. These baseline passes do not eliminate the newly confirmed coverage gaps. Permission symmetry and sort semantics need deliberate decisions; no arbitrary cross-task access bypass or representative-load performance result is claimed.

## Cross-task Kanban placement — 7 November 2026

The user authorized backend and frontend support for reordering cards from different tasks in the same column without filtering. Extracted placement normalization from the workflow handler. Placement now considers nondeleted executable cards across all nondeleted parent tasks in the same project/status, checks the anchor's current task visibility, and normalizes changed sibling ranks with revision increments in one bulk SQL statement within the existing actor/project-locked transaction. PLACE validates an explicitly supplied status against the current status and preserves Review/Done instead of routing through active-status validation. Existing UUID request/response contracts, serializers, idempotency, workflow permissions, audit and immutable accepted history remain in use. Shared rank determines parent checklist relative order as well; no new schema, table or migration was introduced.

Verified backend build, typecheck, lint, API and serializer checks. Unit/privacy suite: 118 tests and eight script tests pass. Full disposable PostgreSQL/Redis integration/API suite: 103 tests pass in 77.47 seconds. Added a subsequent accepted-card/history regression; the focused task workflow suite now passes all 12 tests, covering cross-parent ordering/end placement, replay, stale sibling revision, concurrent placement, rollback, inaccessible anchors and accepted history preservation. Initial test fixture errors (duplicate status name and SQL parameter cast) were corrected before the passing runs.

The frontend enables insertion guides and menu ordering across tasks without a filter, adds Move up/down and saving feedback, and refreshes all card ranks/capabilities after saving. Browser tests created a marked second QA task in the existing verification project, dragged cards across parent tasks within QA Ready, verified desktop reload persistence, repeated dragging at 390×844 and used Move down followed by mobile reload. No page-level mobile overflow. Physical touch hardware was not tested. Frontend lint, typecheck, 27 tests and production build pass; screenshots and the test checklist are in the sibling frontend docs/qa/cross-task-kanban. No existing database migration or real provider operation was run.

### 2026-11-07 — separate-account invitation handoff verification

- Fixed security-email eligibility joins to use `projects_uuid_rows` / `workspaces_uuid_rows`; the old project query referenced the removed `workspace_id` physical column and prevented invitation delivery.
- Project invitation acceptance preserves the active-workspace-membership prerequisite and now returns `WORKSPACE_MEMBERSHIP_REQUIRED` (403), allowing the frontend to explain recovery.
- Confirmed actual workspace/project invitation delivery through temporary inboxes, separate verified reportee/assignee membership, uploaded checklist evidence, reportee acceptance and derived task Done through the running frontend.
- Added `test/invitation-delivery.integration.spec.ts`: both invitation scopes deliver with numeric relations; revoked invitations are suppressed; missing workspace membership produces the explicit recovery error. Passed using a disposable testcontainers database.
- Checks passed: typecheck, lint, build, API contract and response serializer checks, 118 unit tests and 8 script tests. The focused integration passed; the complete integration suite was not rerun for this change. No application database migration or provider configuration change.

## Shared task create/edit wizard — 9 November 2026

Implemented the authorized shared wizard contract in [task-wizard-contract.md](task-wizard-contract.md). Creation now accepts optional classifications, labels, reportee membership, rank and all scheduling fields alongside existing assignments, checklists, deliverable definitions, starter attachments and dependencies. Added `PATCH /projects/{projectId}/task-submissions/{taskId}` using the same section/field vocabulary, task revision and request key. JSON and multipart use the same validation and compensated upload coordinator through the existing TASK_SUBMISSIONS capability provider.

Edit DTO defaults cannot turn omitted values into writes: omitted sections/nested fields remain unchanged, supplied arrays replace active collections, and nullable dates/classifications can be cleared. Existing checklist/document UUIDs and revisions retain identity; document revisions append history and removals use the existing guarded tombstone operations. Dependency replacement preserves standalone removal authorization and successor schedule locks. Reportee transfer happens after related writes, inside the same transaction. Response policy deliberately reuses the reviewed task-submission response serializer; OpenAPI now contains 121 operations and both exported/served artifacts agree.

Checklist branches retain their source link and parent structure but copy no source title, description, scheduling values, assignments or classifications. Both wizard and legacy branch creation require an entered title and executable child checklist work. Every project recalculation checks explicit/calculated branch dates against the source checklist parent's manual boundaries or its previous calculated boundaries, so a new run cannot silently expand the allowed parent window. Existing workflow/history, exact manual-date, calendar, permission, optimistic revision and sorted identity/project-lock rules remain in force. No entities, tables or migration assets changed.

Verified results:

- `npm run typecheck`, `npm run lint` and `npm run build`: passed; no lint warnings.
- `npm run test`: **125 tests across 23 files passed**, including actual HTTP serializer privacy and new omission/date rules. All **8 script tests passed**, including a regression that partial edit schemas do not advertise creation defaults.
- `npm run test:integration`: **110 tests across 23 files passed** in 82.79 seconds, using only fresh testcontainers-created PostgreSQL/Redis. This includes migration, workflow/history, concurrency, provider, API and Swagger coverage.
- Final focused run after extracting the pure date rule and completing schedule-lock guards: **26 tests across 4 files passed** in 18.02 seconds (`task-submissions-http`, `task-submissions`, `task-api-readiness`, `swagger`). The focused run includes two added HTTP cases beyond the full run: transferring reportee during creation/edit with related documents, and clearing nullable schedule dates.
- Parent and branch HTTP tests verify field persistence, omitted-field preservation, explicit-list clearing, existing checklist/document UUID updates, immutable document revision history, classifications, multipart edit uploads, source-link preservation, branch creation/edit date rejection, stale edits, concurrent edit winner, revoked-member replay rejection, late-event rollback and upload compensation.
- `npm run serializers:generate`, `npm run serializers:check`, `npm run api:check`, and `node scripts/generate-frontend-api-reference.mjs --check`: passed; 234 closed response shapes, 131 serializers, 121 operations.
- Focused `scripts/format-spacing.mjs --check` for changed task code/tests/docs passed. `git diff --check` passed. Global `npm run format:check` reports 20 formatting gaps; comparison with each file's HEAD version confirmed **all 20 predate this change**, including the retained contract baseline. Unrelated formatting was left untouched.

The initial sandboxed tests could not open local HTTP sockets or discover the container runtime; authorized test runs with local runtime access completed successfully. Tests used memory storage/test email adapters; no real provider traffic or existing application database access occurred. Existing uncommitted invitation/delivery, checklist placement and task-review work was preserved. No deployment or existing-database migration was performed.

## Clarified one-task metadata boundary — 9 November 2026

Implemented the clarified scope in [task-wizard-contract.md](task-wizard-contract.md): each create/update manages exactly one task and its own checklist/document/dependency metadata. Root and checklist-branch creation use the same `TaskSubmissionDto`; only branches supply `branchFrom`. Change requests remain separate because they arise after execution starts. Nested task/change-request writes, workflow decisions, progress and calculated critical-path/schedule data are rejected as form input.

Closed the remaining distinct branch HTTP flow: JSON `POST /projects/{projectId}/checklist/{id}/branch` now delegates `TaskSubmissionService.createTask` using the full canonical DTO and requires the route source UUID to match `branchFrom`. Its deliberately updated response is `{ receipt, current, replayed }`, replacing `childTaskId`. Both JSON creation routes have the same scoped wizard body-size limit; the canonical submission endpoint continues to handle multipart. The internal branch persistence helper is still transaction-scoped and no longer defines an alternate public form contract.

Added `GET /projects/{projectId}/task-submissions/{taskId}` as the authorized, consistent snapshot for the shared edit form: one task’s editable metadata, checklist/document UUIDs and revisions, local checklist and incoming task dependencies, plus immutable source context for a branch. It contains no child tasks, change requests, workflow decisions, private attachment data or derived outputs. GET uses sorted actor/project locking and current task-manager/source/predecessor authorization; it does not return a partial dependency list that might be destructively saved. PATCH can include the same `branchFrom`, validates its unchanged identity/current revision, and cannot attach or replace a source.

Full-form reconciliation now retains unchanged accepted checklist rows and branch markers without rewriting their revision or status; unchanged document definitions create no extra revision. Actual changes/removals retain workflow and history guards. Identical dependency collections are retained without removal/reinsertion, and replacing local checklist dependencies preserves edges connecting other tasks. Existing omission/empty-list semantics, atomic rollback, concurrency, retries and upload compensation remain verified.

Final verification used **Node 24.22.0**:

- `npm run typecheck`, `npm run lint`, `npm run build`: passed without diagnostics or lint warnings.
- `npm run test`: **127 unit/DTO/contract/HTTP-privacy tests in 23 files passed**, plus **8 script tests**.
- `npm run test:integration`: **117 tests in 23 files passed**, 76.39 seconds, exclusively fresh testcontainers PostgreSQL/Redis. This includes parent/branch create/edit and full-form round-trips, shared alias payload/large-body handling, source immutability, unchanged accepted history/document revision retention, rejection of nested/change-request writes, cross-task dependency preservation, current access checks, stale/concurrent edits, provider compensation/rollback, migration and existing business workflows.
- `npm run serializers:generate` and `npm run serializers:check`: passed, **242 closed response shapes / 137 feature-owned serializers**. New GET is explicitly mapped through `TaskFormResponseSerializer`; compiled HTTP privacy and served Swagger tests pass.
- `npm run api:check` and `node scripts/generate-frontend-api-reference.mjs --check`: passed, **122 operations**, including deliberate branch request/response contract alignment. Updated the frontend guide, generated operation index and entity/service/serializer navigation.
- Focused formatting for changed task code, request parser, contract generators, tests and navigation docs passed; `git diff --check` passed. Global formatting continues to report the same 20 previously verified HEAD formatting gaps; unrelated formatting was preserved.

No frontend, schema/migration asset, existing application database or real storage/email provider was changed. Existing unrelated uncommitted work remains intact. No deployment was performed.

## Frontend app simplification contract — 9 November 2026

Created [frontend-app-simplification-contract.md](frontend-app-simplification-contract.md) as the app-wide frontend improvement plan and linked it from the frontend API guide. It explains the core justification for complete optional task metadata, one task/level per save, shared root/branch create/edit form components, separate document/change-request ownership and workflow actions, and backend-authoritative derived views. Includes app navigation, safe collection replacement, file/version handling, revision/retry recovery, permissions/cache reconciliation, a phased delivery sequence and twelve acceptance scenarios. A combined project tree is explicitly identified as a proposal requiring available authorized/paginated data or an additional agreed backend contract, rather than an already available endpoint.

Documentation-only validation: focused formatting passed; local Markdown links resolved; all three canonical form endpoints matched current OpenAPI; generated frontend reference check passed for 122 operations; `git diff --check` passed. No runtime tests were rerun for this documentation change, and no frontend implementation, backend behavior or deployment changed. Existing uncommitted work was preserved.

## App-wide assignee selection and official task acknowledgement — 11 November 2026

Traced the existing implementation before changing assignment: `ProfileService.discover` already searches opted-in, enabled users app-wide after current workspace/discovery authorization. It does not restrict candidates to project members. Workspace/project invitations have recipient acceptance; task assignment previously had no per-task acknowledgement record. The user confirmed a fresh application, so no legacy assignment needs an exemption from consent.

Task creation (root and branch), wizard editing and standalone assignment now accept app user UUIDs through `assigneeUserIds`. The task-form snapshot returns those user UUIDs directly. The membership-ID input remains a mutually exclusive compatibility selector; reportee selection still uses its separate membership UUID. Identity locks include selected users in sorted order before the project. Existing active membership/invitation prerequisites remain enforced: unavailable membership returns `ASSIGNEE_MEMBERSHIP_REQUIRED` without automatically enrolling users or granting roles.

Added `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`, revision and decision timestamp to the existing TaskAssignee model. Every selection, including self-selection and legacy-selector requests, initially records a pending offer. Only the named authenticated recipient can accept or decline via `POST /projects/{projectId}/tasks/{taskId}/assignment-decision`. XState governs the recipient decision. Authority, status/timestamp, actor audit, retry result and delivery intent are atomic. Retained selections preserve decisions; removal cancels without erasing acknowledgement history; re-invitation requires a fresh decision revision. Old acceptance retries cannot reactivate a cancelled or newer offer.

`GET /projects/{projectId}/assignment-requests` provides validated pagination for the recipient’s pending requests; a task manager can filter by task UUID to inspect all states and hydrate selected-user labels. Pending-request notifications are explicitly routed and readable without exposing full task/file content. Assignee-derived visibility/execution, branching, operational views, schedule/change-request access and task-activity recipients now require ACCEPTED state. Independent reportee/admin authority remains distinct.

Prepared migration 0012 extends the existing assignment table and readonly UUID projection, preserves composite/membership constraints and all 41 application tables, and invents no historical acknowledgement. No original SQL assets 1–9 or prepared numeric migration 0010 were changed. It was applied/reversed/reapplied only inside disposable testcontainers; no existing application database was migrated.

Updated OpenAPI and reviewed serializers, the frontend integration/simplification/wizard contracts, generated endpoint reference and manual API guide. Added [task-assignment-consent.md](task-assignment-consent.md) covering app-wide search, membership prerequisites, recipient consent, notifications, state/retry semantics and schema rollout.

Verification on Node 24.22.0:

- Typecheck, warning-free lint and build passed; API/serializer checks passed for **124 operations / 245 closed shapes / 140 serializers**. Generated frontend reference and current documentation-link checks passed.
- Complete unit/DTO/contract/HTTP-privacy suite: **130 tests across 24 files**, plus **8 script tests**, passed.
- Complete fresh PostgreSQL/Redis testcontainers integration/API suite: **118 tests across 23 files passed in 79.31 seconds**. Populated identity/projection tests explicitly verify new rows are pending without changing original UUID facts; rollback tests now undo consent before testing the preceding rename.
- Final compiled HTTP follow-through: **15 tests passed in 8.88 seconds**, including app-wide discovery of a non-member; actual workspace/project invitation acceptance; pending task offers; inability of a manager to accept for another user; pending visibility denial; explicit acceptance and idempotent replay; checklist execution after acknowledgement; cancellation and fresh acceptance on re-invitation; competing accept/decline decisions; late delivery-failure rollback; pending-notification deduplication; and app-user selection on checklist branch creation.
- Existing workflow fixtures now explicitly arrange acknowledged work before testing execution/review rather than relying on implicit assignment activation. Unit regressions cover consent transitions and user-versus-membership UUID validation.
- Focused changed-file formatting, frontend-reference staleness, local links and `git diff --check` passed. Existing unrelated global formatting debt remains outside scope.

No frontend repository, deployment, existing application database or real storage/email provider was changed. The new schema is prepared and tested, not deployed.

### Browser assignment UX follow-through — 2026-11-11

With the user's approval, enabled people discovery for workspace “kljnhb” and tested the accessible “Frontend 1.4 verification” project. Fixed self-selection discovery: authenticated callers can find their own matching enabled profile without opting into public discovery. Other members still cannot find that opted-out profile; workspace discovery authorization still applies. Added the privacy and workspace-gate regression in `admin-discovery-ownership.integration.spec.ts` and updated the assignment/frontend contracts.

Browser verified app-wide self-search, selection, review, root creation, pending consent display, shared-wizard editing, and pending consent retention on task `ed6f1afc-a8ae-46d2-ab70-b7abc001b71f`. The task remains marked QA and pending. Browser acceptance is not verified: the People panel has no Accept/Decline controls and Inbox is empty. Recorded actionable frontend fixes in the simplification contract; frontend editing is prohibited by repository instructions. Two-person browser testing was not performed; two-account HTTP behavior is covered by the disposable-container suite.

Current follow-through checks: Node 24.22.0 typecheck, lint and build passed. Fresh testcontainers HTTP assignment suite: 15 tests passed in 9.02 seconds. Discovery/ownership suite including the new self-only privacy test: 11 tests passed in 4.18 seconds. No existing application database migration, frontend edit, external provider test, or assignment to another real person was performed.

### App-wide pending offers independent of membership — 11 November 2026

The reported PATCH selected an app user who could be found through app-wide discovery but was rejected by the membership prerequisite. User clarified that pending offers must be allowed for app-wide users while membership/access decisions remain separate. Removed membership validation from offer persistence across root/branch create, wizard edit and assignment actions; enabled/missing recipient validation remains. No automatic enrollment or roles are created. Reportee requirements are unchanged.

Own pending-request reads and recipient declines now work without membership, expose only the reviewed offer metadata and reject manager-filter access. Acceptance and acceptance replay still require active workspace/project membership. Operational task/document access remains guarded independently. Pending notifications can reach non-members; reconciliation includes offer revisions and task/project/workspace availability so revoked offers invalidate cached visibility.

Prepared migration 0013 removes only the assignment-to-project-membership composite foreign key, retaining user/project/task scope constraints and exactly 41 application tables. Original SQL assets and migration 0010 remain untouched. Rollback refuses non-member offer rows rather than deleting consent history; empty/compatible rollback/reapply is covered by the populated checklist migration test. No migration was applied to an existing application database, including localhost. Running this change against the old schema requires the separately controlled schema rollout; it is not represented as a completed live-site repair.

Expanded compiled HTTP coverage for the exact PATCH shape, idempotent replay, non-member root/branch offers, no automatic membership, own limited reads, task-access denial, acceptance membership rejection followed by actual invitation acceptance, decline/cancellation, unavailable recipient rollback, notification delivery, visibility-version invalidation and migration rollback refusal. Updated the API descriptions and frontend/assignment contracts for the clarified policy.

Verification on Node 24.22.0: typecheck, warning-free lint and build passed; API checks passed for 124 operations and serializer generation/check passed for 245 closed shapes / 140 serializers. The final full disposable PostgreSQL/Redis integration/API run passed **119 tests across 23 files in 96.00 seconds**. Unit/DTO/contract/HTTP privacy checks passed **130 tests across 24 files**, with **8 script tests** also passing. The initial unit run was blocked by sandbox listener permissions; rerunning with authorized test socket access passed. Updated legacy rollback coverage to use a nonexistent recipient rather than an enabled non-member, updated migration bookkeeping to 13, and retained the exactly-41-application-tables assertion. Focused formatting, generated frontend-reference staleness and `git diff --check` passed.

### Authorized local migration and original assignment verification — 11 November 2026

User explicitly overrode the existing-database migration restriction for this operation: “Yes, apply migration 0013 to the local database and verify that the assignment PATCH works.” Verified the configured database host was local and migrations 1–12 were already applied; applied only `AppWideTaskOffers1800000000013` transactionally. Confirmed its bookkeeping row exists and `task_assignees_project_id_user_id_fkey` is absent. No other migration was applied.

Using the user's authenticated Chrome account in the original Residential building project, opened task `2585eed7-52a5-4f60-8c29-795848f2cab8` and saved the intended assignee replacement through the edit wizard: Bodedix (`7b5ce45c-8cd5-4c1d-9a46-defc5578233b`) replaces the prior pending selection. The UI showed Task saved, then Bodedix · Pending acceptance and the previous selection · Cancelled. Read-only database verification confirmed task revision increased from 2 to 3, the recipient offer is PENDING revision 1 with null decision timestamp, and both recipient workspace/project membership counts remain zero. The wizard submitted the assignment change using a fresh request key; the earlier failed request key was not manually replayed. No consent was accepted, no role granted and no provider test was sent. No production code changed in this verification turn.

### Automatic invitation and assignment inbox recovery — 11 November 2026

Added recipient-scoped recovery of missing notifications for current workspace/project invitations and pending task offers. Inbox list, unread summary and the live reconciliation stream materialize missing rows using the existing authorization and idempotent inbox-delivery path. This removes dependence on a background worker having processed the event correctly: a delivered-but-missing job and an invitation sent before signup/email verification recover automatically when the eligible recipient connects. Recipient session/identity validation precedes recovery. Dismissed notifications are retained, cancelled/expired/revoked/archived/ineligible offers are excluded, and a genuine new assignment request revision receives its own notification. Recovery does not alter job statuses, membership, consent or provider-email delivery. No tables, API shapes or migrations changed.

Verified on Node 24.22.0: full integration/API suite **127 tests across 24 files** passed using fresh PostgreSQL/Redis testcontainers (83.26 seconds); unit/DTO/contract/compiled HTTP privacy suite **130 tests across 24 files** and **8 script tests** passed. Typecheck, warning-free lint, build, API contract check (**124 operations**), serializer check (**245 closed shapes / 140 serializers**) and diff whitespace checks passed. New tests cover no-worker delivery, delivered-but-missing jobs, live refresh alone, post-signup verification, read/worker concurrency, preserved dismissal plus re-invitation, expired/revoked/mismatched invitations, cancellation, recipient isolation, revoked sessions, no membership/acceptance side effects and 105-offer pagination. No existing application database was migrated and no provider email test was sent.

## Shared task persistence and separate submission updates — 12 November 2026

Ordinary and checklist-branch creation now both use `DatabaseTaskWriter.createTask` → `createTaskRecord`. Removed the branch-specific Task construction, actor/project/parent persistence, assignment writes and checklist insertion loop. Branch authorization, source revision/unfinished-work checks and atomic source-to-child linking remain in the branch operation; default values and wizard detail application are preserved.

The enclosing submission now owns its single saved retry receipt, final schedule recalculation and flushing of collected creation/branch activity with delivery intent. Nested operations contribute their existing domain event snapshots without creating extra CREATE_TASK/BRANCH saved request rows. Standalone internal operation callers retain their existing retry/event/schedule contracts. Kept TASK_CREATED or CHECKLIST_BRANCHED alongside TASK_SUBMISSION_CREATED: these are distinct existing domain events, and dropping them would change history/delivery behavior. Replay emits none of them again.

Added `services/updates/update-task-submission.ts` as the distinct update command and wired it through the typed submissions capability. `createTaskSubmission` accepts creation only. Creation and update reuse `services/shared/execute-task-submission.ts` for transaction locks, upload compensation and atomic completion, with current authorization on replay in a separate shared helper. Existing update patch semantics, receipt operation names, public URLs and response shapes are preserved.

Extended disposable integration regressions to assert one saved submission result for root and branch creation, exact existing domain event counts after concurrent/replayed creation, and direct separate update-command execution/replay with one revision increment and no extra creation events. Existing HTTP suites cover edit omissions, permissions, stale revisions, rollback, concurrent requests and compensation.

Verification on Node 24.22.0: typecheck, warning-free lint and build passed; API export/check retained 124 operations, and serializer generation/check retained 245 closed shapes / 140 serializers. Unit/DTO/contract/compiled HTTP privacy checks passed 130 tests across 24 files plus 8 script tests. The final full disposable PostgreSQL/Redis integration/API suite passed 128 tests across 24 files. Focused changed-source formatting and `git diff --check` passed. Initial sandbox socket restrictions were resolved with test socket access; Docker Desktop was initially stopped and was started for disposable tests. No application database, migration, API contract, frontend or real provider was changed.

## Task module readability and TypeORM-only queries — 12 November 2026

Implemented the task-only study in its recommended order while preserving the preceding shared-persistence work. Task reads now separate loading, visibility and pure response assembly; indexed membership/visibility/attempt lookups replace repeated scans without changing result ordering. Small task updates dispatch to named assignment, reportee, detail and checklist writers. An empty detail patch remains a valid revision/history operation and retains its original retry behavior.

Creation and editing provide separate persistence bodies and exact existing request fingerprints to focused shared upload, preflight/final-transaction, replay and completion functions. Ordinary/branch transaction helpers return explicit activity intent; an activities array no longer implicitly disables retry/scheduling work. Standalone internal wrappers retain their established operation names and retry behavior. Checklist replacement uses a pure removal/rank plan and focused definition, schedule, document and removal helpers. Checklist actions separate the pure decision, evidence/submission persistence and completion/replay response. Scheduling names the lower-bound, natural-finish, forward, upper-bound, backward and output passes and separates immutable run/result persistence. Comment persistence uses named resolved relations, and classification has its own structure file. Existing capability-provider override seams remain intact.

The user explicitly required replacing raw SQL entirely within tasks. All task production direct `.query()`/`queryRows` calls, standalone SQL statements, embedded UUID-view reads and handwritten subqueries were replaced with TypeORM entities, named relations and query builders. This includes authorization share locks, hierarchy traversal, branch parent-date windows, assignment eligibility, historical evidence, scheduling/results, calendar changes, dependency changes, placement/rank updates and activity reads. Public UUID response/history projections remain explicit; numeric keys stay internal. Shared locking/audit/request infrastructure outside tasks and original migration assets are unchanged. Calendar audit values are reloaded to retain PostgreSQL numeric precision. Authorization lock aliases and the primary/order-field selections needed for TypeORM joined pagination were verified against PostgreSQL after initial integration failures exposed those requirements.

Representative named-function sizes (including signatures): `readTask` 123 → 10 lines; `executeTaskSubmission` 177 → 37; `editWizardChecklists` 124 → 47; `applyChecklistAction` 171 → 74; `calculateSchedule` 158 → 36; `applyTaskUpdate` 134 → 86. Larger remaining coordinators were reviewed for permission/replay/revision/write ordering; related steps remain together rather than adding a generic operation framework. Added current developer entry-point guidance to [code-organization-review.md](code-organization-review.md).

Verification on Node 24.22.0:

- Typecheck, warning-free lint and build passed. API export/check retained **124 operations**; serializer generation/check retained **245 closed shapes / 140 serializers**; frontend-reference staleness check passed.
- Full unit/DTO/contract/compiled HTTP privacy suite: **135 tests across 26 files passed**, plus **8 script tests**. New regressions cover checklist replacement/rank planning and the task-only no-raw-SQL architecture boundary.
- Full fresh PostgreSQL/Redis testcontainers integration/API suite: **129 tests across 24 files passed in 88.21 seconds**. Existing authorization, current-access replay, assignment consent, immutable evidence, migration/table invariants, concurrency and late-failure rollback cases passed; a new regression preserves empty detail updates and replay revisions. No existing application database was used.
- Changed-file repository formatting check and `git diff --check` passed. Repository-wide `format:check` still reports **19 untouched files** with existing formatting debt outside the task refactor; those files were not reformatted.

No frontend, other feature production code, schema migration, live application database, deployment or real storage/email provider was changed. Behavioral verification is the recorded suites; no manual browser exercise was added for this internal refactor.

## Junior NestJS task-module study — 12 November 2026

Performed a source-level junior-developer walkthrough of the current task module and recorded detailed notes in [code-organization-review.md](code-organization-review.md#junior-nestjs-developer-readability-study--12-november-2026). Distinguished NestJS/TypeScript/TypeORM basics, necessary application security/reliability/domain knowledge, specialist scheduling knowledge and optional architectural complexity. Traced creation and updates, reviewed DI/provider seams, manual writer construction, synthetic edit validation, types/names/folder ownership, side-effect ownership, serializers and test discovery. Prioritized reducing conceptual/navigation overhead rather than adding helpers or chasing function lengths. The notes explicitly preserve the prior 15-capability decision pending deliberate revision, public contracts and transaction/security invariants. This is a static assessment, not an observed junior usability test. Only documentation changed; runtime suites were not rerun. Documentation formatting, local links and diff whitespace were checked.

## Implemented junior NestJS task readability study — 12 November 2026

Implemented the authorized study and deliberately superseded step 26's fixed fifteen-capability design. Removed all fifteen task symbol/value forwarding providers, their implementation-derived interfaces and aggregator. Controllers now use concrete injected task services; those services inject Database/Storage and call plain focused helpers. Replaced the manually instantiated injectable DatabaseTaskWriter with the stateless saveTaskRecords function and TaskWriteCommand. Existing same-manager, late-failure rollback and identity-before-project tests now exercise actual Nest service/infrastructure injection rather than asserting a provider count.

TaskCreationService.createTask and TaskUpdateService.editTask explicitly own preflight, staging, final authorization/locking/replay, persistence, completion and compensation. TaskFormService owns form reads. Removed the callback operation executor, TaskSubmissionOperation, creation/edit forwarding facades and the extra creation coordinator. Ordinary and branch task persistence still share the same writer. A data-only TaskSubmissionContext shares the security/completion inputs without hiding an operation callback. Edit controller ownership moved to updates; public routes, operation IDs and response policies remain.

Removed synthetic edit-to-create normalization, fake validation task/checklist data and recursive deletion of inherited DTO defaults. Explicit declared optional patch DTO fields and separate readTaskCreationPayload/readTaskEditPayload functions preserve omitted/null/empty-list behavior. Create/edit validation share focused source/file/dependency rules; omitted lag remains zero at validation/persistence without changing retry fingerprints. A test-characterized byte counter preserves the previous edit size-limit boundary while only the actual patch reaches validation/persistence. Added omission, retained-definition, local dependency, file/hash, nonmutation and byte-limit regressions. The API request-schema generator needed a focused correction so a rich-text validator does not inject a creation default into an explicit patch field; its regression passed. Regenerated both API artifacts, retaining 124 operations and all reviewed response shapes.

Added explicit ProjectAccess, TaskAccess, TaskCreationContext and ChecklistBranchContext interfaces; replaced indirect return-derived progress/transition types with existing named interfaces. Standardized task ESM imports, removed the transaction helper alias, distinguished runTaskUpdate from its transaction action and removed unused positional identities from focused writers. Updated current navigation, glossary, operation lifecycle and junior change/test recipes. The module now contains **302 TypeScript files versus 327 at the study baseline**, with the reduction coming from forwarding/descriptor machinery rather than removed security rules.

Verification on Node 24.22.0:

- Typecheck, warning-free lint and build passed. API export/check retained **124 operations**; serializers generate/check retained **245 closed shapes / 140 serializers**. Frontend-reference staleness passed.
- Full unit/DTO/contract/compiled HTTP privacy suite: **141 tests across 27 files passed**, plus **9 script tests**.
- Full fresh disposable PostgreSQL/Redis integration/API suite: **129 tests across 24 files passed in 90.63 seconds**. This includes actual service injection, same active manager, injected late rollback, lock ordering and the existing permission/replay/concurrency/immutable evidence/compensation/migration/table-invariant tests. The first run exposed test teardown ownership and a Swagger default discrepancy; both were corrected and the complete suite rerun successfully.
- Changed-file repository formatting, documentation local links and diff whitespace passed. The repository-wide formatting check still reports the same **19 untouched files outside this refactor**; no broad unrelated formatting rewrite was performed.

No other feature production logic, schema migration, existing application database, frontend, deployment or real storage/email provider was changed. Shared API-generation support and its regression were adjusted only to describe the explicit edit DTO accurately. Runtime verification is the recorded automated suites; no browser exercise was performed for this internal refactor.

## Remaining task readability simplifications — 13 November 2026

Implemented the follow-up study in its recommended order. NewTaskInput/NewTaskDependency give ordinary and branch persistence one date/dependency vocabulary and required collections. The legacy internal entry normalizes once while retaining original retry payloads, planned-date aliases and FF shorthand; form creation retains the original initial history snapshot before wizard metadata. Removed the redundant preparation/forwarding path and no-op form schedule audit call.

ChecklistSnapshot exposes explicit camelCase fields and truthful absence types. lockChecklistEntry is separate from readChecklistEntry; action responses no longer dynamically rename keys. Existing branched-source undefined status and null stage remain unchanged. Named task/checklist dependency comparators compare endpoints/type/lag independent of property/list order, preserve multiplicity, and avoid replacing unchanged edge identities/revisions.

Document replacement has explicit starter/deliverable entry points and focused loading, removal, definition and attachment helpers, retaining the same manager, ownership/revision checks and side-effect order. ChecklistWorkState supplies boolean branch/pending/accepted facts to the shared XState decision evaluator; execution still records actual reopened-attempt UUIDs. No fabricated attempt IDs are needed for capability previews. Updated the developer guide and implementation assessment.

Verification on Node 24.22.0:

- Typecheck, warning-free lint and build passed. API export/check retained **124 operations**; serializers generate/check retained **245 closed shapes / 140 serializers**. Frontend-reference staleness check passed.
- Full unit/DTO/contract/compiled HTTP privacy suite: **148 tests across 29 files passed**, plus **9 script tests**. New regressions cover legacy normalization/nonmutation, dependency comparison and capability/execution permission parity.
- Full disposable PostgreSQL/Redis integration/API suite: **132 tests across 24 files passed in 91.90 seconds**. Added planned-date history/retry, explicit checklist snapshot/branch absence and unchanged dependency identity regressions. Existing permissions, rollback, replay, concurrency, immutable evidence and schema invariants passed. The first run exposed interference from a new manual-date fixture; its bounds are now cleaned up before later tests, and the new MOVE request supplies its required target. The corrected focused file and complete suite both passed.
- Changed-file formatting, documentation links and git diff whitespace passed. Repository-wide format:check still reports **19 untouched files** with existing formatting debt outside this task refactor.

No schema migration, existing application database, other feature production logic, frontend, deployment or real storage/email provider was changed in this follow-up. Task production code retains its TypeORM-only persistence boundary. Verification is automated; no measured junior usability study or manual browser exercise was performed.

## Follow-up junior task readability assessment — 13 November 2026

Reviewed the post-refactor task controllers, services, creation/edit/completion flow, schedule access, dependency linking, access snapshots and shared replay checks. Added six prioritized, concrete simplification examples to code-organization-review.md: explicit scheduling management checks, clearer field/reportee write ownership, consistent internal task snapshot names, direct created-checklist identity results, readable local identity lookups and replay-aware assignee-validation branches. Distinguished necessary Nest/TypeORM concepts and application transaction/domain rules from optional implementation complexity. Proposed changes preserve initial history snapshots, reportee timing, retry fingerprints, current authorization and public contracts; none were implemented in this study. Documentation formatting, relative links and diff whitespace are checked separately. Runtime checks were not rerun for this documentation-only assessment; it is not an observed junior usability study.

## Applied task folders and remaining readability study — 13 November 2026

Applied role-first navigation with controllers/dtos/services/queries/serializers grouped by tasks, checklists, comments, scheduling and views; grouped pure rules by tasks/checklists/scheduling. Moved checklist workflows into services/checklists, transaction orchestration into services/shared, database validation/lookups into queries, and retained small pure transformations in helpers. Added enums for existing domain string-union definitions and constants for fixed request/event vocabulary and submission-limit ceilings. Added providers/ guidance for genuine custom bindings without restoring symbol/value forwarding wrappers. Ordinary concrete Nest services and Storage remain directly registered. Existing source consumers, bootstrap runtime-limit reader, tests and documentation links use the new locations.

Implemented the six remaining study findings. Explicit requireManager calls replace scheduling's boolean permission flag. Narrow TaskDefinitionPatch persistence, assignment replacement, label writes, checklist scheduling and final reportee selection now have distinct named owners. Removed duplicate task schedule writes and creation assignment reconciliation while retaining initial TASK_CREATED snapshots and final reportee timing. TaskAccessSnapshot uses camelCase UUID fields and JsonValue. Shared persistence returns created checklist UUIDs directly in input order; form processing no longer reloads rows and matches by rank. Dependency linking names intermediate identities. Preflight selects direct-user versus membership validation explicitly while final persistence retains identity discovery, sorted identity-before-project locks and current authorization/assignee checks before replay. TaskUpdate's internal contract now belongs in interfaces rather than a service implementation.

Focused disposable PostgreSQL regression files passed **24 tests across 2 files**, covering rank-independent checklist mapping, initial/final history and reportee timing, one assignment offer and disabled direct-user replay. Verification on Node 24.22.0:

- Typecheck and warning-free lint passed. Removed stale compiled output and completed a clean build. API export/check retained **124 operations**; serializers generate/check retained **245 closed shapes / 140 serializers**. Frontend-reference staleness passed.
- Full unit/DTO/contract/compiled HTTP privacy suite: **148 tests across 29 files passed**, plus **9 script tests**. Pure scheduling/checklist tests moved with their rule files and remain included.
- Full fresh disposable PostgreSQL/Redis integration/API suite: **135 tests across 24 files passed in 90.33 seconds**. Existing permission, retry, concurrent decision, rollback, immutable evidence, assignment consent, storage compensation and schema/migration invariants passed alongside the new regressions. No existing application database was used.
- Changed-file formatting, documentation relative links and diff whitespace passed. Repository-wide format:check still reports the same **19 untouched files with existing formatting debt** outside this task change.

No schema migration, public route/response change, existing application database operation, frontend, deployment or real storage/email provider operation was performed. The bootstrap change only follows the moved runtime-limit reader. Task persistence remains TypeORM-only. Readability was assessed through source navigation and behavioral tests; no observed junior usability study or manual browser exercise was performed.

## Task-wide naming study — 13 November 2026

Studied declarations and representative mixed-boundary scopes across the complete task module using AST counts and source walkthroughs. Found 51 interfaces without I, 54 correctly Dto-suffixed request classes, 14 entities, 11 services, 10 controllers, 62 generated serializers, 9 type aliases and one validator beside DTOs. Identified ScheduleResult's interface/entity collision and local ambiguity between UUID lists/entities, form DTOs/legacy persistence inputs, snapshots/read bundles and retry payloads/results. Added a complete proposed I-interface mapping, role vocabulary, concrete examples, DTO/entity/union/enum/serializer exceptions, safe import/file conventions and prioritized migration/verification sequence to code-organization-review.md. No production names or behavior changed. Documentation formatting, relative links and diff whitespace are checked; runtime checks were not rerun for this study.

## Task naming study implementation — 13 November 2026

Applied all 51 reviewed interface names with I prefixes, role-specific vocabulary and .interface.ts files. Updated symbol references, direct imports, intentional re-exports, tests and documentation links without retaining legacy interface export aliases. Renamed the selected non-interface unions without I prefixes. Scheduling uses IScheduleCalculationResult for the complete algorithm output and ScheduleResultEntity as a local import alias; the actual entity class/metadata remains ScheduleResult.

Clarified mixed-boundary variables and parameters across task services/controllers/queries: DTOs, persistence inputs/patches, actor/reportee/assignee UUIDs, entity instances, map keys/values, file metadata/staged files/storage keys, retry payloads, replay results and persistence changes. Injected properties identify their concrete service and Database dependencies use database. Internal form contexts use taskSelections; internal detail bundles distinguish access, entities, progress and read rows. Public response and retry fields remain unchanged. Renamed the three persistence levels to insertTaskEntity, saveNewTaskRecords and persistTaskFormCreation and the pure retry builders to buildTaskFormRetryPayload/buildLegacyTaskRetryPayload, including source filenames/callers.

Preserved runtime DTO/entity/controller/service/serializer class names, operation IDs, public fields, relation targets and request/event literals. TaskSubmissionInput remains an alias for the existing DTO because exported API schemas reference it. Both API JSON artifacts were verified byte-for-byte unchanged against copies captured before the naming edits. A declaration scan verified all 51 interfaces have I names and .interface.ts files. Updated the current developer guide; the earlier study remains a dated record.

Verification on Node 24.22.0:

- Typecheck and warning-free lint passed; clean compiled output was rebuilt. Serializers generate/check retained **245 closed shapes / 140 serializers**; API export/check and frontend-reference checks retained **124 operations**. Both API artifacts were also verified byte-for-byte unchanged from the pre-naming copies.
- Final clean-build unit/DTO/contract/compiled HTTP privacy suite: **148 tests across 29 files passed**, plus **9 script tests**. The declaration inventory confirms **51 I-prefixed interfaces in .interface.ts files** and **54 unchanged Dto-suffixed request classes**.
- Final normal disposable PostgreSQL/Redis integration/API suite: **135 tests across 24 files passed in 87.85 seconds**. Existing permission, current-access replay, lock-order/concurrency, rollback, immutable evidence, assignment consent, history/fingerprint and storage compensation cases passed. No existing application database was used.
- Two earlier full runs each returned one unexpected HTTP 404 in different task-form/dependency cases (134/135 passed each). Isolated HTTP-file reruns passed all 15 tests, a temporarily traced complete run passed 135/135, and the final uninstrumented clean-build complete run passed 135/135. The unexpected errors were not reproduced under tracing, so their cause remains unconfirmed. No production permission/behavior change or retry masking was introduced to obtain a pass. Kept only an assertion message that exposes the dependency response body on failure; removed all temporary filters/tracing from tests and compiled output. The issue was subsequently traced and resolved in the HTTP-listener investigation below.
- Changed-file formatting, documentation links and diff whitespace passed. Repository-wide format:check still reports **19 untouched files with existing formatting debt** outside this task refactor.

No schema migration, existing application database, frontend, deployment or real storage/email provider was changed. The work changes internal task names and necessary consumers; public DTO/response identities, entity relation targets, routes, operation IDs and persisted request/event vocabulary remain stable. Automated verification does not constitute an observed junior usability study.

## Fixed intermittent task HTTP 404s — 13 November 2026

Traced the failing transport with low-impact buffered diagnostics and extended HTTP fixture history. Reproduced an unexpected 404 even on an invalid request that should return 400. The decisive failing response had an empty text/html body, no normal application security headers and no corresponding application ErrorFilter record. Deliberate permission NOT_FOUND responses continued through the normal filter.

Isolated the problem from all application/database code: a minimal native Node server automatically started by Supertest bound to IPv6 wildcard ::, while Supertest requested IPv4 127.0.0.1. Request index **754** returned 404 with **zero requests received by the owned server**. Explicit IPv4 binding delivered every request across **5,000 listener allocations**. This confirms the observed failure belongs to the implicit listener/address-family boundary; the host's lower-level IPv4 port-routing mechanism was not identified or changed.

Added startHttpTestApplication, which awaits listen(0, '127.0.0.1') once per fixture. Updated all six Supertest HTTP application fixtures and retained their app.close() teardown. Added a deterministic regression: old app.init()-only behavior failed because the server was unbound; fixed setup passes with sequential/concurrent request ownership/counts, one stable IPv4 address, a genuine unknown-route 404 and final listener closure. No production routing, permission, persistence, identity, retry or serializer logic was changed. Restored the temporarily instrumented application filter byte-for-byte and removed temporary diagnostic filters/hooks/assertions/stress scenarios.

Verification on Node 24.22.0:

- The new listener regression was run against the old init-only implementation and failed deterministically with server.address() === null. It passed after explicit IPv4 startup and verified sequential/concurrent delivery, request counts, stable address, genuine unknown-route 404 behavior and listener closure.
- Three independent fresh PostgreSQL HTTP-history stress runs passed all **16 tests per run**, including a temporary 40-round-trip scenario after the existing 15 scenarios: **120 additional task form round trips**, without retry masking. The temporary stress scenario was removed before the normal suite.
- Final unit/DTO/contract/HTTP privacy suite: **149 tests across 30 files passed**, plus **9 script tests**.
- Final normal disposable PostgreSQL/Redis integration/API suite: **135 tests across 24 files passed in 85.53 seconds**, with no unexpected 404s. An earlier verification attempt suffered a prolonged environment stall (1,658.69 seconds, hook/test/fork-worker timeouts); after checking Docker health and confirming no disposable containers remained, the unchanged suite passed at its normal duration. Timeouts were not increased and retries were not enabled.
- Typecheck, warning-free lint and clean build passed. Serializers generate/check retained **245 closed shapes / 140 serializers**; API export/check and frontend-reference checks retained **124 operations**. Both API artifacts remain byte-for-byte unchanged from before this fix.
- Changed-file formatting, documentation links and diff whitespace passed. Repository-wide format:check still reports the same **19 untouched files with existing formatting debt** outside this fix.

No production task/application behavior, public contract, schema/migration, existing application database, frontend, deployment or real storage/email provider operation was changed. The previous unexplained HTTP 404 limitation is resolved by an owned, matching IPv4 test listener; the host's lower-level port-routing behavior was not modified.

## Task acceptance joins workspace and project — 14 November 2026

Replaced the separate membership prerequisite for a valid pending task acceptance. The authenticated recipient now joins the task's workspace and project in the same EntityManager transaction as assignment acceptance, audit history, saved request result and delivery intent. Missing/inactive memberships receive the existing protected Member roles; active memberships and roles are preserved. Existing identity-before-project locks serialize membership writes. Stale/cancelled/unauthorized decisions cannot enroll anyone, declines grant nothing, and acceptance replays require current access rather than restoring revoked membership. No separate membership invitations are required.

Updated the assignment controller documentation and frontend integration/wizard/consent contracts. This supersedes the earlier membership prerequisite recorded above. Kept all public routes, response shapes, 41 tables and migration assets unchanged. No frontend or existing application database was modified, and nothing was deployed.

Verification on Node 24.22.0:

- Typecheck, warning-free lint and build passed. Serializer generate/check retained 245 closed shapes / 140 serializers; API contract and frontend reference checks retained 124 operations.
- Unit/DTO/contract/compiled HTTP privacy: 149 tests across 30 files passed, plus 9 script tests.
- Complete disposable PostgreSQL/Redis integration/API suite: 135 tests across 24 files passed in 90.54 seconds.
- Final expanded compiled task HTTP regression file: all 15 tests passed in 12.20 seconds on a fresh disposable PostgreSQL container. Covers acceptance without invitations, standard roles, preserved active Owner role, late-delivery rollback of both membership grants, duplicate retry without duplicate memberships, recipient-only decisions, stale/cancelled offers, concurrent accept/decline, access revocation on replay and joining again through a separate pending offer.
- Changed TypeScript files pass Prettier; diff whitespace and frontend reference checks pass. Repository-wide format:check still reports the same 19 untouched files with existing formatting debt.
- Initial sandbox-only test attempts could not bind HTTP listeners or access Docker. Re-running with approved local listener/Docker access passed as recorded above; no default or existing database was used.

The frontend still contains its existing invitation-prerequisite wording; its repository is outside this task's authorized scope. The backend and updated handoff contracts now support immediate joining when Accept task succeeds.

## 14 November 2026 — reopening reason and connected task flows

User-authorized frontend workflow improvements required a small backend contract extension. Individual checklist commands reject a blank REOPEN note; task-level reopening requires a note and forwards it to each checklist. The existing transactional CHECKLIST_REOPENED audit event stores the trimmed reason alongside the accepted attempt identity. Accepted submission/evidence records remain unchanged. Authorized project activity now exposes nullable reason and public resourceId fields through its explicit serializer; only reopening events expose a reason. No migration or existing application database was used.

Validation: backend build, TypeScript, lint, serializer/API checks, 149 unit/privacy tests, 9 tooling tests and all 135 disposable integration tests passed. The compiled task HTTP regression checks omitted/empty/whitespace reasons, persisted reason, the activity response and retained workflow history. Frontend browser evidence is maintained in the sibling frontend docs/qa/workflow-improvements directory.

## 16 November 2026 — workflow experience audit and repair plan

Completed a read-only browser walkthrough of the running app across project/task/checklist, document, change-request, inbox, access and account surfaces. Recorded 20 observed findings with priorities, concrete repairs and acceptance criteria in [the workflow experience audit](workflow-experience-audit.md), plus a sequenced implementation backlog and an explicit role/state verification matrix. Confirmed modal-over-drawer task editing and obsolete membership-prerequisite wording against the current backend consent contract. Alternate-role decisions, saves/failure recovery, mobile and keyboard behavior remain unverified; this is not an exhaustive defect inventory or implemented repair.

Only audit/progress documentation changed. No frontend source, business records, credentials, provider operations, existing databases, schema or deployment changed. Documentation formatting and diff whitespace were checked; runtime suites were not rerun for documentation-only work.

## 16 November 2026 — backend workflow trace and simplification plan

Traced assignment offers/consent, checklist submission/review, document definition/file/evidence lifecycles and scheduling inputs/calculation/results through controllers, DTOs, services, rules, queries, serializers and handoff contracts. [The backend workflow plan](backend-workflow-simplification-plan.md) records source-backed gaps, complete process traces, six implementation packages and behavioral/privacy/concurrency acceptance checks. Confirmed generic task notification destinations, first-run/replay checklist response differences, hidden history continuation, standalone document retry gaps, omitted-description clearing and dropped scheduling error details. Existing shared transition policy and transactional protections should be retained.

This delivery changes documentation only; proposed API and production fixes are not implemented. Formatting, local document links and diff whitespace passed. Runtime/typecheck/build/integration suites were not rerun because no executable code or contracts changed. No frontend, provider, schema, migration, existing database or deployment operation occurred.

## 16 November 2026 — implemented all six backend workflow simplification packages

Applied the six packages in [the workflow simplification plan](backend-workflow-simplification-plan.md). The [workflow API contract](workflow-api-contract.md) records exact action/revision/retry semantics, omission/null/empty behavior, current-versus-historical result handling and intentional client compatibility changes. Updated the selected requirements, implementation plan, reviewed response baseline, generated Swagger copies, response serializers, endpoint reference and compiled HTTP contract fixtures.

- Checklist first-execution/replay responses share one assembler and both include current task progress. Action hints expose additional required inputs using the same REOPEN reason rule as execution. Embedded evidence/note histories advertise continuation beyond 100 rows.
- Assignment offers have a recipient-only minimal read endpoint and decisions include original receipts plus freshly authorized offer/navigation context. Inbox destinations distinguish ASSIGNMENT_OFFER and CHECKLIST with exact submission identity where available; pending recipients receive no full task/file access. Acceptance still atomically joins standard memberships, preserves active roles and never restores revoked membership on replay.
- Standalone document define/upload/pin now require validated idempotency keys and use the existing saved-request table. Upload payload hashes include document identity, bytes, filename, MIME type and size; concurrent identical retries create one attachment, changed-payload reuse conflicts, new keys intentionally create new versions, and failed/unreferenced staging bytes use existing compensation. Document metadata PATCH preserves omitted fields. Definition history, attachment versions, pinned outputs and immutable accepted evidence remain distinct.
- Document lists batch latest-file metadata and expose per-action capability hints using the existing executable-document guard, caching eligibility per owner within the list transaction. Definition/file history pages have independent offsets/limits and continuation metadata. No list read contacts storage.
- Schedule writes retain historical top-level fields/receipts and expose current run/project/input/target revisions and normalized inputs. Calculation errors retain allowlisted resource details only after checking current access to the affected item. Schedule reads distinguish READY, NOT_CALCULATED and NOT_IN_RUN, expose safe selected-run calendar interpretation and label historical timing/current-title semantics. Existing calculation-token advancement, advisory-versus-blocking rules and atomic rollback remain unchanged.

Final verification on **Node 24.22.0**:

- `npm run typecheck`, warning-free `npm run lint` and `npm run build` passed. Compiled output was rebuilt; no application database migration was run.
- `npm test`: **150 tests across 30 files passed**, including DTO/contracts and actual HTTP privacy mapping, plus **9 tooling tests passed**. The added HTTP privacy regression exercises nested offer context and schedule absence with deliberately injected private fields.
- `npm run test:integration`: **142 tests across 25 files passed in 167.49 seconds**, using testcontainers-created disposable PostgreSQL/Redis fixtures only. Seven new compiled workflow HTTP tests cover non-member offer navigation/recipient isolation, acceptance replay/current context, create/upload/pin deduplication, concurrent same-key uploads, changed-payload conflicts, revoked upload replay, late delivery rollback/staging cleanup, independent history pages/latest summaries, 101 evidence/note revisions with continuation, fileless review/immutable acceptance after reopening, exact checklist destinations, current schedule revisions, original receipts after later edits, serialized conflict details, ordinary-reader calendar context, absent results, historical/current-title semantics, explicit recalculation without input edits and hidden graph identity suppression. Existing authority, race, rollback, branch/progress, immutable history and **41-table** checks also passed.
- `serializers:generate` / `serializers:check` passed with **286 closed response shapes / 155 explicit serializers**. API export/check and generated frontend-reference check passed with **125 operations**, including the one new recipient-offer read. The selected compiled response fixture was deliberately updated for approved response additions; older request/retry assertions now exercise required document keys and historical receipt versus replay flags.
- Changed-file formatting, relative documentation links and `git diff --check` passed. Repository-wide `format:check` still reports **17 untouched files** with existing formatting debt; none were reformatted as unrelated cleanup.

Initial verification exposed missing root `pkid` selections in two new TypeORM relation projections; these were corrected without exposing numeric identity. New test fixtures were corrected to use unique session hashes and a separate submitter/reportee for notifications, preserving intentional self-notification suppression. A Node 24 unit run concurrent with the integration suite timed out in the existing 5-second compiled-startup test; the unchanged suite passed alone in 2.28 seconds. Timeouts were not increased and test retries were not enabled. Earlier exploratory checks used the shell's Node 22 default; the final results above use the required Node 24 runtime.

No frontend, other repository, schema/table/migration asset, existing application database, real S3/email service or deployment was changed. Real provider behavior remains operationally unverified; uploads in tests used memory-backed storage doubles. Frontend adoption is still required for the deliberate document write-key requirements, new notification variants, mutation current contexts and explicit schedule absence states. These are documented handoff changes, not implemented frontend fixes.

## Frontend workflow verification follow-up — 16 November 2026

A real disposable frontend workflow exposed a populated schedule override history failure: `listScheduleOverrides` omitted required `actorSnapshot`, so the actual response mapper correctly rejected the result. The query now forwards the existing immutable snapshot. No response allowlist, actor snapshot, history record, schema/table or migration was broadened or rewritten.

Added a compiled HTTP regression to `test/workflow-simplification.integration.spec.ts`: create an override, list populated history through the actual privacy mapper, verify the original empty actor snapshot and public actor UUID without private fields, restore prior inputs, and verify the original event remains unchanged alongside the new event.

Verified with Node 24.22.0: typecheck, lint, build, serializer check (286 closed shapes / 155 serializers), API check (125 operations), 150 unit/privacy tests plus 9 tooling tests, and the full 143-test / 25-file integration suite passed. Integration duration: 106.37 seconds; fresh Testcontainers databases only. The first unit attempt could not bind localhost inside the sandbox; the approved rerun passed. The first integration run caught a test assumption expecting a populated actor snapshot; the assertion was corrected to preserve the existing empty snapshot and the complete suite passed. No historical snapshot was fabricated to satisfy that assertion.

The frontend follow-up in the separately authorized frontend 1.4 repository passed 125 tests, typecheck, lint, build, API and architecture checks. Browser checks exercised assignment acceptance and a complete submission/return/resubmission/withdrawal/acceptance/reopening cycle, evidence preview and independent history paging. Further browser access was declined; responsive and final visual checks remain explicitly unverified in its workflow verification report. Test servers were stopped; existing application services/data and real S3/email were not changed.

## Forgot-password unknown email — 18 November 2026

Changed forgot password to return HTTP 404 `EMAIL_NOT_FOUND` for an unregistered email before creating reset credentials or delivery intent. Updated selected requirements and generated Swagger descriptions. Existing enabled-account delivery, verification resend and disabled-account behavior remain covered by regression tests.

Verified on Node 24.22.0: typecheck, lint, build, serializer generate/check (286 shapes / 155 serializers), API check (125 operations), 150 unit/privacy tests plus 9 tooling tests and all 145 integration/API tests across 25 files passed (107.90 seconds). The compiled HTTP regression checks the public error code/request ID and no account/delivery writes for the unknown email. Integration fixtures used Testcontainers disposable databases only; no real email, migration or deployment was performed. Changed TypeScript formatting and diff whitespace passed.

# Reusable NestJS architecture template — 17 November 2026

Created [the generic backend template](../templates/nestjs-backend/README.md), including a copyable project instruction and illustrative base-entity/serializer code. Covers the requested `id`, `pkid`, `created`, `updated` base; NestJS Express, strict TypeScript ESM, TypeORM/PostgreSQL, class DTOs and XState; no runtime raw SQL; reviewed schema-migration exceptions; named relations, UUID privacy, response policies, transaction managers, authorization/retry/concurrency, outbox/compensation, testing and operational practices. The source application's 41-table rule and historical assets are intentionally not imposed on new projects.

Verified: Prettier write/check for the new template and `git diff --check` passed. This is documentation with illustrative snippets, not a compiled runnable starter; no typecheck, lint, build, unit/integration/API suites or migration tests were run for this documentation-only change. Existing entities and application behavior remain unchanged; adopting inherited timestamps in this application requires a separately reviewed schema plan. Preserved pre-existing working-tree edits.

## Checklist branching is the only child creation path — 18 November 2026

Removed writable parentTaskId from task creation, task edit and move DTOs, including inherited details and internal legacy normalization. Deleted ordinary child-creation authorization/persistence and reparenting logic from move/edit handlers. Ordinary creation always writes a root task; only checklist branching supplies a child parent. Move now changes rank within existing ancestry. Source checklist records remain on their owning task and retain their child link; nested branches retain both task ancestry and checklist links. Existing branch permission/revision, immutable source/history, transaction, scheduling and progress rules remain in place. Historical retry fingerprints and the edit byte-limit calculation retain their prior null-parent snapshot field; this is boundary compatibility data, not a writable selector.

Updated selected requirements, implementation plan, wizard/frontend handoff and both generated Swagger artifacts. Requests supplying parentTaskId, even null or the current parent, now return 400. Read/form responses retain read-only parentTaskId for tree display; form clients must omit it when saving. No direct-child or reparenting implementation remains behind the endpoints.

Verified on Node 24.22.0:

- Typecheck, warning-free lint and build passed. Serializer generate/check passed with 286 closed response shapes / 155 serializers; API and generated frontend-reference checks passed with 125 operations.
- Final unit/DTO/compiled HTTP privacy run: 150 tests across 30 files passed, plus 9 tooling tests.
- Final complete integration/API suite: 146 tests across 25 files passed in 210.90 seconds, using Testcontainers-created disposable PostgreSQL/Redis fixtures. The added compiled HTTP regression rejects direct create/edit/move selectors (null and UUID), rejects parent injection on both branch HTTP routes, creates a single child on concurrent identical retries, creates a grandchild through the child's checklist, rejects child detachment/reparenting/edit bypasses without changing the task, and verifies rank-only moves preserve both levels of source checklist links and ancestry. Existing branch authority, rollback, derived progress, immutable history, concurrency and 41-table checks passed.
- Changed TypeScript and handoff/plan formatting and git diff whitespace checks passed. Repository format:check reports 18 files with pre-existing formatting debt, including older progress document sections; unrelated formatting was left intact.

The initial sandbox run could not access Docker or bind localhost. Approved test runs used disposable containers/local listeners only. The first full run passed 143 tests and caught three old form-save fixtures echoing read-only parentTaskId; those fixtures now omit the field as documented. The historical edit-byte-limit characterization explicitly retains its old null-parent snapshot rather than changing the production byte limit. Final suites passed without retries or increased timeouts.

No frontend/other repository, existing database, schema/table/migration asset, deployment or real S3/email operation was changed. Historical existing unlinked child records were not rewritten; this change governs new creation and structure writes.

## Recursive branch status, scheduling and critical path — 18 November 2026

Branched source checklist reads now expose effectiveStage from the linked child task, using the existing whole-project iterative progress rollup; task-detail progress follows the same child aggregate even when its navigation identity is visibility-filtered. Source workflow state remains null in persistence. Historical action replay retains its receipt but reads the source's current derived stage. Source capabilities reject every workflow action and placement, including same-column ordering; the pure command decision now also rejects a linked source before transition logic. Existing definition/rank locking is retained. Wizard schedule writes skip unchanged values and explicitly enforce project-scoped schedule eligibility before changed inputs, preventing independent scheduling of branch markers.

Recursive scheduling no longer freezes descendants inside a previous run's calculated parent envelope. Only explicit manual parent dates constrain the branch; calculated envelopes expand/shrink with descendants. Removed the obsolete previous-result lookup and its per-branch query path, and batch-selected the required parent/child fields with public-result lookup maps. Dependencies still resolve branch sources to executable descendants without source-duration double counting. Corrected summary total float to the minimum executable-descendant float, with summary late dates shifted by that float and critical=true for zero/negative float; this fixes a later-starting critical descendant being hidden by a different child's earlier envelope start. New runs identify working-day-cpm/2. Old successful runs/snapshots remain immutable. Workflow-only status changes do not create redundant CPM runs because they change no schedule inputs.

Updated selected requirements, implementation plan, task wizard/frontend/workflow contracts, including the deliberate replacement of old calculated-parent date caps. No new endpoint or response field was added: existing effectiveStage/progress/critical/float/date fields now consistently carry derived summary values. The checklist board remains executable-card-only; source summaries and links are read from task details.

Verified on Node 24.22.0:

- Typecheck, warning-free lint and build passed. Serializer generate/check retained 286 closed response shapes / 155 serializers. API and frontend-reference checks retained 125 operations. Changed source/test/handoff formatting and git diff whitespace passed.
- Unit/DTO/compiled HTTP privacy: 153 tests across 30 files passed, plus 9 tooling tests. New pure regressions cover nested progress through all workflow stages, nested dependency expansion without source duration, late-starting critical descendants, duration/dependency changes, positive/zero/negative summary float, and projected driving dependency identity.
- Complete disposable PostgreSQL/Redis integration/API suite: 148 tests across 25 files passed in 103.91 seconds. Existing permission, history, retry, rollback, real database concurrency, privacy and 41-table checks passed.
- Final expanded compiled task HTTP file: 18 tests passed in 15.49 seconds on a fresh Testcontainers PostgreSQL fixture. New recursion cases verify two linked branch levels, every manual workflow/PLACE rejection, all source capabilities denied, atomic rollback of an attempted wizard reorder, partial 50% rollups and reopening through both ancestors, persisted source status/rank/revision remaining unchanged, nested schedule growth beyond an earlier calculated parent envelope, inherited source dependency timing, independent source override denial, changed durations updating both branch summaries and their successor, historical Gantt equality, contradictory manual-bound rollback with no new successful run, critical-path changes as an independent path becomes longer/shorter, and idempotent explicit recalculation.

During targeted verification, fixtures were corrected to send all required nullable override dates, preserve PostgreSQL numeric-string precision, read schedule run history as its existing array response, and expect manual-bound conflicts from the existing CPM guard. The previous branch-window regression now uses explicit parent manual bounds rather than relying on obsolete calculated caps. No checks were disabled, retries enabled or timeouts increased. Existing repository formatting debt reported earlier remains outside these changes.

No existing application database, migration/table/schema asset, frontend source, other repository, deployment or real S3/email provider was changed. Frontend adoption is required for the derived source display, movement controls and current-run refresh behavior described in the contracts.

## Task-only change requests and frontend coordination — 2026-12-03

Implemented the user-approved hierarchy lifecycle in [the frontend handoff](change-request-frontend-handoff.md). Requests belong only to tasks; accepted assignees raise to their task reportee and reportees raise to their parent's reportee. One request retains a UUID route snapshot and moves upward, then returns its answer one level at a time. Only the original requester accepts final resolution or reopens a final request. Reportee changes require an explicit takeover; previous route/decision snapshots remain in immutable activity history. The six states are OPEN, ESCALATED, AWAITING_WORK, RESOLUTION_PROPOSED, RESOLVED and CLOSED. Comments do not change status; specialist/checklist request inputs and specialist commands are rejected, while historical tables/rows/links remain preserved.

Added immutable optional task-to-request links through canonical parent/branch task creation and editable-form reads. Receiving reportees can also require implementation work after a higher answer, or close without accepted resolution. Required/contextual tasks are distinguished; required work persists across escalation and blocks proposing, passing down and accepting a solution until every required task has accepted derived completion. Deleted work does not satisfy the gate. Linking tasks updates request revision, history and delivery in the same transaction. Request actions never perform task/checklist execution. Lists and project activity apply the full current request visibility policy before pagination. A regression guards PostgreSQL negative JSON indexing at currentLevel=-1, so replacing a reportee cannot reveal a returned request that its detail endpoint denies. The existing activity reason field now exposes original immutable command explanations to participants; unvisited ancestors/admins receive no request events. Notifications follow the receiving reportee/requester and recheck access. All participating reads/writes use the transaction manager; affected identities are discovered, sorted and locked before the project, then rechecked before decisions. Routing rules are pure and separate from persistence.

Prepared migration 0014 retains exactly 41 application tables and original SQL assets 1–9. It preserves legacy request statuses/revisions privately, existing UUIDs, checklist/reviewer/history rows and JSON payloads, and adds route/work fields plus one named task relation with a tenant-composite FK. Legacy approved requests become proposed resolutions; rejected/cancelled requests become closed. Known parent escalations are reconstructed. Untouched upgrades can roll back; rollback refuses new/changed request decisions or task links. No existing application database was migrated, synchronization remains disabled and no real provider was contacted.

### Backend verification

- `npm run typecheck`, warning-free `npm run lint`, production build and `git diff --check` passed.
- API export/check passed with **125 retained operations**. Deliberately revised only request lifecycle responses/inputs and optional task relation/form fields; serializers generate/check passed for **288 closed shapes / 156 explicit serializers**.
- Final `npm test`: **154 tests across 31 files passed**, including compiled HTTP privacy tests, followed by **9 Node script checks passed**.
- Final `npm run test:integration`: **158 tests across 26 files passed**, 109.55 seconds, using only fresh Testcontainers PostgreSQL/Redis databases.
- Ten compiled multi-user request HTTP scenarios pass: three-level upward routing/downward confirmation, insufficient-answer return, original-requester acceptance/retry/reopen, required-task accepted completion without changing source work, obsolete input/command and outsider rejection, conflicting decisions with one committed result, explicit reportee takeover/history, required-work persistence/invalid-link rollback, JSON/base64 and multipart retry parity, exact binary downloads/tombstones/permissions, receiving-reportee local work after a higher answer, and a deterministic PostgreSQL reportee-replacement race returning AUTHORIZATION_CHANGED_RETRY without acquiring a new identity after the project lock.
- Populated numeric-identity/rename upgrade and guarded rollback suites pass. Source response fixtures deliberately reflect the user-approved request contract, with frozen message/file shapes added for HTTP validation.

Initial sandbox runs could not access Docker or bind localhost; the approved reruns above used local listeners and disposable services. Docker Desktop was initially stopped and was started for testing. The first full regression found the missing TRANSFER target and two outdated migration assumptions; these were corrected before the final passing run. The first new file scenario lacked its frozen message response schema fixture; it was added and all ten HTTP scenarios then passed. No skipped or failed checks are counted as passes.

### Frontend integration

The user explicitly expanded scope to send the handoff to the existing `archkalinga-frontend-v1.4` chat and coordinate implementation/browser verification. Sent the concrete handoff to its existing chat, **Update project navigation and dashboard**. The frontend agent copied the final handoff into the sibling frontend's docs and implemented the new statuses, capabilities, routing, required/contextual task creation and stale-state recovery against a disposable backend. The frontend reports 140 passing tests and ten passing HTTP integration groups using its real JSON/multipart message transport. Live browser checks passed three-level routing, downward confirmation/requester acceptance/reopen, required work creation/completion, receiving-reportee work, closure, takeover, task-only creation, immutable history explanations and mobile layout. Browser testing exposed and fixed live-update draft loss: local command/message/create drafts survive server invalidation, remain scoped to authenticated user/project/request or task, and clear on signout/account change; stale decisions require explicit review. The frontend identified the missing immutable activity explanations; the backend projection/filter fix and privacy regressions passed before the final full run. Frontend/browser results are recorded separately in that repository's `docs/change-request-integration-progress.md`; backend HTTP success alone is not evidence of browser completion. No frontend source edits were made by this backend chat.

Frontend completion evidence: [the frontend verification report](../../archkalinga-frontend-v1.4/docs/change-request-integration-progress.md) records passing production build, TypeScript, source/scripts ESLint, formatting, feature architecture, whitespace and API checks (125 typed adapters / 119 application integrations), 140 tests and ten grouped live HTTP checks. It distinguishes browser interaction from normal HTTP completion of browser-created work. The native browser file chooser and every download UI path were not separately automated; actual frontend JSON/base64 and multipart transport with byte-exact downloads passed. Real provider delivery remains unverified/outside this authorized test scope. The frontend-owned disposable stack was stopped after verification, and the final handoff copy matches the backend document.

## Change request notifications and email — 4 December 2026

Confirmed the worker's email allowlist still used obsolete `CHANGE_REQUEST_RESOLVE`, so current change request lifecycle actions never queued workflow email. Recipient selection also returned only the next responsible user; closure could select the acting reportee and omit the requester entirely after actor exclusion.

Implemented inbox plus workflow email for creation, escalation, proposed resolution, required work, pass-down, acceptance, return, closure, reopening, transfer and linked resolution tasks. Creation targets the receiving reportee; subsequent updates target the requester, routed reportees and explicit recipient, deduplicated with actor exclusion and current authorization. Thread messages remain inbox-only. Workflow emails use the existing adapter/provider idempotency path, a change-request subject and generic inbox link. Inbox insertion and email intent remain in one worker transaction. No new endpoints, schema changes, real provider sends or existing-database operations. Previously delivered events are not backfilled. Documented the separate worker requirement in configuration.md.

Verified:
- Typecheck, lint, production build, serializers generate/check (288 closed shapes / 156 serializers), API export/check (125 operations) and git diff --check passed.
- Full existing unit/compiled HTTP privacy run: 154 tests / 31 files passed; all 9 Node script checks passed. New lifecycle notification policy suite separately passed all 12 tests, covering every supported important event and inbox-only messages.
- Full disposable Testcontainers integration/API suite: 159 tests / 26 files passed in 160.90 seconds. New creation/closure regression verifies exact recipients, concurrent deduplication, rollback of inbox/email intent and suppression of email after membership revocation using TestEmailAdapter. Existing workflow/concurrency/HTTP/worker suites remain green.
- Initial sandbox unit attempt failed to bind 127.0.0.1; rerun with local-listener/disposable-service access passed. Repository-wide format:check reports 16 existing unchanged files; none are part of this change. Real email provider delivery and the running application's worker health/configuration remain unverified; no credentials were accessed or changed.

## Local Docker recovery — 11 December 2026

Read ignored `.env` without logging credentials. Existing host PostgreSQL on
localhost:5432 accepted a read-only connection and reported 42 public base tables
(application plus metadata); this was not a schema compatibility audit. No
existing database migration, synchronization, seeding or data reset was run.

Added `compose.local.yaml`, separate from deployment Compose, reusing host
PostgreSQL via host.docker.internal and the existing .env settings. Built
`archkalinga-v14:local` from the current source with the existing Dockerfile;
clean npm installation, production TypeScript/API build and production prune
passed. Created only project-local Redis/API containers and persistent Redis/
cleanup volumes. Existing host Node listener on 7014 and other containers were
preserved; container API binds loopback 17014, Redis loopback 6384.

Verified Compose validation, Redis PING/PONG, healthy API/Redis container status,
and HTTP 200 /health/ready both inside the API container and through host port
17014. Typecheck, lint, serializers:check (288 shapes / 156 serializers),
api:check (125 operations) and git diff --check passed. No unit/integration/API
regression suite was run for this operational Compose addition; authenticated
flows, full schema compatibility, browser CORS and real providers remain
unverified. Worker image/configuration is prepared under opt-in delivery profile,
but worker remains stopped because real Resend could send queued emails without
separate secure approval. No provider test or bucket operation was performed.
