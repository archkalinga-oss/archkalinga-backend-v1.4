# Workflow API contract — 16 November 2026

This is the implementation handoff for all six packages in [the backend simplification plan](backend-workflow-simplification-plan.md). The selected OpenAPI contract is authoritative for exact fields. All identities below are public UUIDs. No new tables or migrations are required.

## Revision, action and recovery matrix

| Intent                                                  | Request / precondition                                                                      | Authority and result                                                                                                             | Retry / recovery                                                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Select task assignees                                   | Canonical task form or assignment action; task revision; user UUID selections               | Task manager creates pending offers, not accepted responsibility                                                                 | Keep key/body on uncertain keyed writes; omission preserves selections; `[]` cancels selections                                                         |
| Decide assignment                                       | POST `/projects/{projectId}/tasks/{taskId}/assignment-decision`; assignment offer revision  | Only named recipient; ACCEPT joins missing/inactive workspace/project membership with standard Member roles; DECLINE grants none | Same key/body returns original receipt with authorized current offer context; revoked access never restored on replay                                   |
| Submit / accept / reject / withdraw / reopen            | POST `/projects/{projectId}/checklist/{itemId}/commands`; checklist revision                | Current assignee submits/withdraws; current owning reportee accepts/rejects/reopens                                              | Same key/body; receipt is historical, current/checklist/task progress/advisories are fresh. Refetch/reconcile stale revision before a new action        |
| Add/revise review note                                  | POST checklist `review-notes`; checklist revision, stable `noteId` for revision             | Current reportee during active review; note revisions append                                                                     | Same key/body; new intentional note revision uses new key and current checklist revision                                                                |
| Define document                                         | POST task `documents`; required key, kind, name, optional description/checklistItemId       | Manager; DELIVERABLE requires checklist ownership, STARTER/REFERENCE do not accept checklist ownership                           | Same key/body creates one definition; changed intent needs a new key                                                                                    |
| Edit document metadata                                  | PATCH document; document revision; optional name/description                                | Manager on executable work; supplied content appends definition history                                                          | Omitted fields preserved, `description: ""` clears; no supplied change fields rejects. This edit is not keyed: refetch after uncertain outcome          |
| Upload file version                                     | POST document `files`; multipart `file` and required `idempotencyKey`                       | Assignee for DELIVERABLE; manager for STARTER/REFERENCE; executable work                                                         | Same key/document/hash/name/type/size returns same attachment/version. Same key with changed payload conflicts. New key intentionally appends a version |
| Pin output as input                                     | POST document `references`; STARTER document revision, source attachment UUID, required key | Target manager and current source access; source must be DELIVERABLE                                                             | Same key/body pins once; newer source versions never update the pinned target automatically                                                             |
| Edit item schedule / restore override                   | PUT schedule item / POST restore; target task/checklist revision                            | Target manager and executable target; required reason, full nullable scheduling inputs for PUT                                   | Historical receipt plus current target revision/inputs and current project/run context                                                                  |
| Change dependencies, calendar or explicitly recalculate | Dedicated schedule operations; project schedule input revision                              | Existing successor-management/admin rules remain authoritative                                                                   | Same key/body; atomic calculation failure preserves prior inputs/run. Explicit recalculation advances the concurrency token even without input edits    |
| Change project planning                                 | PUT schedule `planning`; project revision                                                   | Schedule administrator                                                                                                           | Same key/body; returns original receipt and fresh project/run context                                                                                   |

`expectedRevision` is never a timestamp. Project revision, schedule input revision, calendar revision, checklist revision, document revision and assignment revision are independent. API descriptions identify the correct source. Use returned revisions rather than locally incrementing counters. A 409 requires reconciling user intent, not silently substituting a newer revision.

## Checklist inputs and evidence

`requiredFields` on action capabilities describes additional mandatory input: REOPEN requires nonblank `note`. Other current actions have no mandatory extra fields beyond action/revision/key. MOVE can select `targetStatusId` (defaults to canonical In progress); PLACE can supply `placement.beforeItemId`, with null/end semantics as documented in the integration contract. Optional submit/review notes remain optional. Capability eligibility and input requirements supplement each other; the server rechecks both. Schedule advisories do not become execution blockers.

Submission captures exact active definition revision and latest available attachment, or a legitimate fileless record. Acceptance/reopening never rewrites captured evidence. Checklist history retains its existing arrays and adds `evidencePage` / `notesPage` (`limit`, nullable `nextOffset`). When non-null, follow `/history/{submissionId}/evidence` or `/notes` with that offset. Embedded pages stop at 100 and explicitly advertise continuation.

## Assignment and notification navigation

GET `/projects/{projectId}/assignment-requests/{assignmentId}` returns recipient-only minimal context: offer identity/status/revision, task title/UUID, project/workspace names/UUIDs and `canDecide`. It does not grant access to the task description, files or other assignees. Cancelled/decided offers have `canDecide: false`; missing/deleted/archived/other-recipient offers fail safely. The original list route remains: without taskId it lists the recipient's pending offers; with taskId it is a manager view of all task offer states. Keep these as separate client use cases.

Assignment decisions retain their top-level historical fields and add `receipt`, `replayed` and `current`. After ACCEPT refetch workspace/project choices and task capabilities; after DECLINE do not navigate to protected task detail unless independently authorized.

Notification `destination` now includes:

- `ASSIGNMENT_OFFER`: projectId, taskId and `id` (assignment UUID); open minimal offer context before task detail.
- `CHECKLIST`: projectId, taskId, `id` (checklist UUID), nullable submissionId; open the named checklist/history and resolve current action eligibility there.
- Existing INVITATION, PROJECT, TASK, CHANGE_REQUEST and ACCOUNT_SECURITY variants retain their meaning.

Consumers must recognize the new variants; do not treat every task-bearing update as TASK. Old review notifications are historical events, not proof of a pending decision. Current authorization is checked on inbox reads and destination access; cancelled offers are filtered from pending notification eligibility. No frontend repository was changed by this backend delivery.

## Documents: three independent identities

| Concept             | Meaning                                                               | Read/write contract                                                                      |
| ------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Definition revision | Name, description and requirement at a point in history               | Document PATCH appends revision; document revision is the concurrency precondition       |
| File version        | Uploaded bytes or pinned source bytes                                 | Attachment UUID plus sequential `version`; never use definition revision as file version |
| Submission evidence | Exact definition revision and optional attachment captured for review | Read via submission history; newer definitions/uploads do not mutate it                  |

GET task documents now includes bounded `latestFile` metadata and `capabilities` for editDefinition/upload/pinOutput/removeDefinition. Hints reuse the executable-document guard and do not replace write authorization. File availability is metadata-derived; actual content fetch can still return ATTACHMENT_UNAVAILABLE without leaking bucket keys.

Document history accepts `versionsOffset`/`versionsLimit` and `revisionsOffset`/`revisionsLimit` independently, with `versionsPage`/`revisionsPage` continuation metadata. Existing offset/limit remain fallbacks for both. `currentVersion` is independent of page offsets. Query search/sort applies to task document lists; history sequences remain newest-first by their own revision/version counters.

REFERENCE-kind means a named task reference definition. The legacy `/references` action means **pin a DELIVERABLE attachment as STARTER input**; it does not create a REFERENCE-kind definition. Routes are retained for compatibility. The newly required document write keys are a deliberate request-contract change: clients must send them for define/upload/pin; do not automatically retry older unkeyed clients.

## Schedule reads and writes

Schedule writes retain old top-level runId/inputRevision (and dependencyId/projectRevision where previously returned). They add `receipt`, `replayed`, `current`. Receipt/top-level fields identify the original committed operation; current identifies the current run, inputRevision, projectRevision and normalized target inputs/revision for item edits/restores. Dependency/calendar/planning/recalculation writes have `current.target: null`. A replay after a later edit must not replace current data with the historical receipt.

Item reads return READY with existing timing fields, NOT_CALCULATED when no run exists, or NOT_IN_RUN when the selected run has no target row. This deliberately replaces the old ambiguous null result. Gantt includes status, `titleSource: CURRENT` and calendar interpretation. Calendar summaries come from the selected immutable run and expose timezone, workingWeekdays, hoursPerDay, WORKING_DAYS basis and `datesAreInstants: false`; they expose no private graph or calendar exception reasons. Full calendar administration permissions remain unchanged. A null summary means no run/interpretation is available, not UTC by assumption.

Date strings represent calendar dates, not instants to timezone-convert. Historical timings use current visible titles; this is not a historical title snapshot. Advisories remain guidance. Calculation errors retain narrowly reviewed UUID details only when the caller can currently access that affected item; hidden graph identities remain excluded. Provider/storage internals and raw exception details remain private.

### Populated override history verification

`GET /projects/{projectId}/schedule/overrides` includes the stored `actorSnapshot`, including an existing empty snapshot, through the normal audit serializer. Reading or restoring an override does not manufacture actor history. Restoring appends a new event and leaves the original event intact. The populated list and restore are covered together by compiled HTTP privacy regression tests.
