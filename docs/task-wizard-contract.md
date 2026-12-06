# Shared task create/edit wizard

Reportee handoff completion (6 December 2026): `current` is nullable. When an
authorized save transfers the reportee and removes the submitting manager's task
read access, the save commits and returns its receipt with `current: null`. Close
the form and return to an authorized project view; do not refetch private task
details or treat null as a failed save. Retained read access returns the usual task
response. Later reads and retries recheck current authorization; the former manager
cannot use an old key to regain edit authority or private task access.

Current workflow additions and deliberate request/response changes are documented in [the workflow API contract](workflow-api-contract.md).

Use `POST /projects/{projectId}/task-submissions` to create either a parent task or a task branched from a checklist item. Use `PATCH /projects/{projectId}/task-submissions/{taskId}` to edit an existing task atomically with the same field names and sections. Both accept JSON or multipart with one JSON `payload` field and named binary parts. Both return `{ receipt: { taskId, runId }, current, replayed }`, mapped through the reviewed task serializer. OpenAPI contains the complete validated request schemas.

Creation requires an `idempotencyKey` and `task.title`. All other form fields are optional. Editing requires `idempotencyKey` and the task's `expectedRevision`; omitted sections and nested fields stay unchanged. Explicit empty arrays replace a collection with no active items, subject to existing permission and immutable-history rules. A checklist branch must retain executable checklist work. `branchFrom` is the only branch-specific section. Creation uses it to link the source checklist; editing may include the same link and its current checklist revision as immutable context. Editing cannot attach, detach or replace the source.

## Task fields and related data

| Section                     | Fields and behavior                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `task`                      | `title`, rich/text `description`, `rank`, `assigneeUserIds` (legacy `assigneeMembershipIds`), `reporteeMembershipId`, `taskTypeId`, `priorityId`, `severityId`, `labelIds`, `durationDays`, `earliestStartDate`, `manualStartDate`, `manualFinishDate`, `manualScheduleReason`                                                                                                                                                     |
| `checklists`                | New rows: `localId`, `title`; optional `description`, scheduling fields and `deliverables`. Existing rows: UUID `id` and `expectedRevision`; omitted row fields remain unchanged. `localId` can be supplied for dependency mapping; otherwise the existing UUID is its key. Supplied order becomes rank. Rows omitted from a supplied list are tombstoned if removal is allowed.                                                   |
| `checklists[].deliverables` | Document definitions with `name` and optional `description`. Editing an existing definition uses its UUID `id` and `expectedRevision`; revisions append history. Omission preserves definitions, `[]` tombstones active definitions.                                                                                                                                                                                               |
| `starterDocuments`          | New definitions use `name`, optional `description`, and either `mode: UPLOAD` with `fileKey`, or `mode: FROM_DELIVERABLE` with `sourceAttachmentId` and optional source task/document UUID checks. Existing definitions use UUID `id` and `expectedRevision`; metadata-only edits may omit `mode`. Adding a file appends an exact attachment version. Omitted definitions in a supplied list are tombstoned; bytes/history remain. |
| `dependencies`              | Checklist edges `{ predecessor, successor, type, lagDays? }` referencing checklist `localId`s, or existing checklist UUIDs when `checklists` is omitted. Supplying the collection replaces dependencies between this task’s own checklists. Edges connecting other tasks are preserved. Existing dependency removal retains scheduling-administrator and successor-management checks.                                              |
| `taskDependencies`          | Incoming predecessor edges `{ predecessorTaskId, type, lagDays? }`; omission preserves them, `[]` clears incoming edges. Existing outgoing task edges are preserved.                                                                                                                                                                                                                                                               |
| `branchFrom`                | `{ checklistItemId, expectedRevision }`, where revision belongs to the source checklist. On creation requires nonempty `checklists`; `task.parentTaskId` is not accepted. On edit the source identity is immutable and its revision is checked.                                                                                                                                                                                    |

Assignee search is app-wide discovery and uses **user UUIDs** in `assigneeUserIds`; `assigneeMembershipIds` is a compatibility alias and must not be mixed with it. Reportee input remains an active project membership UUID. Pending offers can target enabled app users without membership; explicit recipient acceptance atomically joins the workspace/project with standard Member roles wherever needed, preserving active roles and requiring no separate invitation acceptance. See [the assignment contract](task-assignment-consent.md). Classification and label UUIDs must be active in this project. Omitted reportee on creation means the actor; empty assignee/label arrays mean no assignments/labels. Classification UUIDs and schedule dates accept `null` to clear their nullable values. Duration inputs are positive integers; detail responses retain their existing numeric-string/null representation. Omitted descriptions default to empty only for newly created rows.

Use **GET `/projects/{projectId}/task-submissions/{taskId}`** to hydrate the shared edit form. It returns exactly one task’s editable `task`, `checklists` (with deliverable definitions), `starterDocuments`, local `dependencies`, incoming `taskDependencies`, `expectedRevision`, and optional source `branchFrom`. It does not embed child tasks, change requests, lifecycle state, calculated progress, critical path or schedule results. Existing IDs and revisions allow safe reconciliation, and duration/lag inputs are returned as numbers. The readonly `taskId` identifies the form; remove it and the read-only `task.parentTaskId`, then add a fresh `idempotencyKey` when sending editable fields to PATCH. This read requires current task-manager authority; unavailable source/predecessor access fails closed rather than returning a partial editable collection. Document history, attachment content, project memberships and classification options retain their existing endpoints.

Each create/edit request operates on **one task at one level**. Create a checklist branch later by submitting the same create DTO with `branchFrom`. Nested task writes and change requests are rejected by both DTOs. Change requests arise after execution starts and remain in their own lifecycle. Workflow actions and derived calculations remain separate from metadata fields.

A complete form can retain unchanged accepted checklist rows and branch markers without changing their revisions or status. Unchanged document definitions append no revisions. Actual edits or removals still enforce the existing history/workflow locks, and stale retained UUID revisions fail. Replacing local checklist dependencies preserves links to other tasks; unchanged dependency collections do not require removal authority.

## Checklist branches

A branch starts from scratch: it copies no source checklist title, description, duration, date, assignment or classification. The source checklist remains linked to its child task, and the child's structural parent is the source checklist's owning task. Editing cannot move that branch to a different parent.

Branch dates must respect explicit manual boundaries on the source checklist's owning task. Calculated parent boundaries are derived envelopes and expand or shrink with descendant work; a previous run is never an implicit constraint. Existing working-calendar, dependency and exact manual-date rules still apply; impossible manual schedules can return their existing conflict errors before the branch-window error. Dates use the existing working-day finish-boundary convention.

The existing JSON POST `/projects/{projectId}/checklist/{id}/branch` now accepts **the same `TaskSubmissionDto`** and returns the same `{ receipt, current, replayed }` response as canonical creation. Its `branchFrom.checklistItemId` must equal the route checklist UUID. This deliberately replaces the old narrow `{ title, checklist, ... }` body and `childTaskId` response. The alias uses the same wizard JSON size limit. Use `/task-submissions` for JSON or multipart uploads; there is no distinct public branch-form DTO.

## Edit example

```json
{
  "idempotencyKey": "edit-task-example-0001",
  "expectedRevision": 3,
  "task": {
    "title": "Updated task title",
    "priorityId": null,
    "assigneeUserIds": [],
    "labelIds": []
  },
  "checklists": [
    {
      "id": "f818a977-25bf-4612-9f5f-6b19ecbf4ce3",
      "expectedRevision": 2,
      "title": "Updated checklist title"
    }
  ]
}
```

This preserves the task description, dates, reportee and omitted document/dependency sections. It cancels the selected assignment requests/assignments and clears labels and priority. The retained checklist keeps its description, dates and deliverables; other active checklist rows are removed only if their existing workflow/history rules allow it.

Writes, revisions, calculation runs, history, saved retry results and delivery intent share one EntityManager transaction. Identity locks are sorted before project locks. Concurrent edits with the same task revision cannot both succeed. Replays recheck current access and manager authority; revoked memberships cannot replay a previous success. Invalid dependencies, stale revisions, locked definitions, unauthorized removals, invalid branch dates or late delivery failures roll back the entire edit; uploaded bytes are compensated. Accepted submissions/evidence remain immutable. Workflow actions, derived status/progress, review and reopening remain separate business actions, not wizard fields.

## One task, two creation contexts

```json
{
  "idempotencyKey": "create-one-task-0001",
  "task": {
    "title": "Prepare drawings",
    "description": "Task information entered from scratch",
    "assigneeUserIds": [],
    "labelIds": []
  },
  "checklists": [
    {
      "localId": "review",
      "title": "Review drawings",
      "deliverables": [{ "name": "Reviewed drawings" }]
    }
  ]
}
```

That creates one root task. To create one branch instead, use exactly the same fields and add `branchFrom: { checklistItemId, expectedRevision }` with the source checklist UUID/revision; do not send `task.parentTaskId`. No child task or change-request array belongs in either request. The source checklist stays on its owning task, while this request manages only the newly created branch’s own metadata.

Child creation is checklist branching only. The source checklist remains on its owning task and links to the child, whose parent is derived from that source. Creation/edit task inputs and move inputs reject `parentTaskId` (including null). Move requests contain only `expectedRevision` and `rank`, preserving ancestry. Task/form responses retain read-only `parentTaskId` for the tree.

### Recursive branch summaries — 18 November 2026

A branched source checklist remains a link on its owning task. Its public `effectiveStage` and `progress: { stage, percent }` follow the linked child task's recursively derived progress. Persisted source status fields stay null; `statusId` stays null/absent because a summary has no independent or custom workflow status. Read the derived stage, never treat null status identity as executable TODO work. Source capabilities reject MOVE, PLACE (including ordering within the same column), SUBMIT, ACCEPT, REJECT, WITHDRAW and REOPEN with BRANCHED_SOURCE_NOT_EXECUTABLE. Definition/rank edits remain locked; independent source schedule overrides fail BRANCHED_SOURCE_READ_ONLY. Edit the executable descendants or linked child task instead. Existing action retries can return their historical receipt without performing another action; current source stage is freshly derived. Refresh ancestor task details after descendant mutations. The checklist board continues to list executable cards only; task details retain the source marker and child navigation.

Recursive scheduling recalculates the whole project in the mutation transaction. Dependencies referring to a source resolve to the linked child's executable descendants, including nested branches. Source rows add no independent duration. Computed source dates match their linked child task; parent calculated envelopes expand/shrink with descendant dates instead of freezing the previous successful run's bounds. Explicit manual task dates remain hard constraints, and contradictory changes roll back their inputs, result pointer, history and retry receipt.

New calculations use `working-day-cpm/2`. Summary total float is the minimum executable-descendant total float; a summary is critical when that minimum is zero or negative. Summary early dates span descendant work; summary late dates shift that envelope by the minimum float, and free float is the minimum descendant free float. Flags on task/source summaries mean they contain critical work, not extra executable activities on the path. Gantt rows remain distinct UUID projections; do not sum source and child durations or count both as execution. A new successful run updates current results; explicit historical run reads remain unchanged. Re-fetch the current Gantt/affected schedule results after schedule mutations, using returned run/revision context rather than calculating criticality in the client.

Workflow-only checklist actions immediately change derived stage/progress but do not alter CPM inputs; they do not require a redundant new schedule run. Schedule input/dependency/calendar/structure mutations already recalculate atomically. Explicit POST `/projects/{projectId}/schedule/runs` remains available with the project input revision and an idempotency key.
