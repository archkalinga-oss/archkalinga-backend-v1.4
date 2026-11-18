# Shared task create/edit wizard

Current workflow additions and deliberate request/response changes are documented in [the workflow API contract](workflow-api-contract.md).

Use `POST /projects/{projectId}/task-submissions` to create either a parent task or a task branched from a checklist item. Use `PATCH /projects/{projectId}/task-submissions/{taskId}` to edit an existing task atomically with the same field names and sections. Both accept JSON or multipart with one JSON `payload` field and named binary parts. Both return `{ receipt: { taskId, runId }, current, replayed }`, mapped through the reviewed task serializer. OpenAPI contains the complete validated request schemas.

Creation requires an `idempotencyKey` and `task.title`. All other form fields are optional. Editing requires `idempotencyKey` and the task's `expectedRevision`; omitted sections and nested fields stay unchanged. Explicit empty arrays replace a collection with no active items, subject to existing permission and immutable-history rules. A checklist branch must retain executable checklist work. `branchFrom` is the only branch-specific section. Creation uses it to link the source checklist; editing may include the same link and its current checklist revision as immutable context. Editing cannot attach, detach or replace the source.

## Task fields and related data

| Section                     | Fields and behavior                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `task`                      | `title`, rich/text `description`, `parentTaskId`, `rank`, `assigneeUserIds` (legacy `assigneeMembershipIds`), `reporteeMembershipId`, `taskTypeId`, `priorityId`, `severityId`, `labelIds`, `durationDays`, `earliestStartDate`, `manualStartDate`, `manualFinishDate`, `manualScheduleReason`                                                                                                                                     |
| `checklists`                | New rows: `localId`, `title`; optional `description`, scheduling fields and `deliverables`. Existing rows: UUID `id` and `expectedRevision`; omitted row fields remain unchanged. `localId` can be supplied for dependency mapping; otherwise the existing UUID is its key. Supplied order becomes rank. Rows omitted from a supplied list are tombstoned if removal is allowed.                                                   |
| `checklists[].deliverables` | Document definitions with `name` and optional `description`. Editing an existing definition uses its UUID `id` and `expectedRevision`; revisions append history. Omission preserves definitions, `[]` tombstones active definitions.                                                                                                                                                                                               |
| `starterDocuments`          | New definitions use `name`, optional `description`, and either `mode: UPLOAD` with `fileKey`, or `mode: FROM_DELIVERABLE` with `sourceAttachmentId` and optional source task/document UUID checks. Existing definitions use UUID `id` and `expectedRevision`; metadata-only edits may omit `mode`. Adding a file appends an exact attachment version. Omitted definitions in a supplied list are tombstoned; bytes/history remain. |
| `dependencies`              | Checklist edges `{ predecessor, successor, type, lagDays? }` referencing checklist `localId`s, or existing checklist UUIDs when `checklists` is omitted. Supplying the collection replaces dependencies between this task’s own checklists. Edges connecting other tasks are preserved. Existing dependency removal retains scheduling-administrator and successor-management checks.                                              |
| `taskDependencies`          | Incoming predecessor edges `{ predecessorTaskId, type, lagDays? }`; omission preserves them, `[]` clears incoming edges. Existing outgoing task edges are preserved.                                                                                                                                                                                                                                                               |
| `branchFrom`                | `{ checklistItemId, expectedRevision }`, where revision belongs to the source checklist. On creation requires nonempty `checklists` and is incompatible with an independently supplied `task.parentTaskId`. On edit the source identity is immutable and its revision is checked.                                                                                                                                                  |

Assignee search is app-wide discovery and uses **user UUIDs** in `assigneeUserIds`; `assigneeMembershipIds` is a compatibility alias and must not be mixed with it. Reportee input remains an active project membership UUID. Pending offers can target enabled app users without membership; explicit recipient acceptance atomically joins the workspace/project with standard Member roles wherever needed, preserving active roles and requiring no separate invitation acceptance. See [the assignment contract](task-assignment-consent.md). Classification and label UUIDs must be active in this project. Omitted reportee on creation means the actor; empty assignee/label arrays mean no assignments/labels. Classification UUIDs and schedule dates accept `null` to clear their nullable values. Duration inputs are positive integers; detail responses retain their existing numeric-string/null representation. Omitted descriptions default to empty only for newly created rows.

Use **GET `/projects/{projectId}/task-submissions/{taskId}`** to hydrate the shared edit form. It returns exactly one task’s editable `task`, `checklists` (with deliverable definitions), `starterDocuments`, local `dependencies`, incoming `taskDependencies`, `expectedRevision`, and optional source `branchFrom`. It does not embed child tasks, change requests, lifecycle state, calculated progress, critical path or schedule results. Existing IDs and revisions allow safe reconciliation, and duration/lag inputs are returned as numbers. The readonly `taskId` identifies the form; remove it and add a fresh `idempotencyKey` when sending the remainder to PATCH. This read requires current task-manager authority; unavailable source/predecessor access fails closed rather than returning a partial editable collection. Document history, attachment content, project memberships and classification options retain their existing endpoints.

Each create/edit request operates on **one task at one level**. Create a checklist branch later by submitting the same create DTO with `branchFrom`. Nested task writes and change requests are rejected by both DTOs. Change requests arise after execution starts and remain in their own lifecycle. Workflow actions and derived calculations remain separate from metadata fields.

A complete form can retain unchanged accepted checklist rows and branch markers without changing their revisions or status. Unchanged document definitions append no revisions. Actual edits or removals still enforce the existing history/workflow locks, and stale retained UUID revisions fail. Replacing local checklist dependencies preserves links to other tasks; unchanged dependency collections do not require removal authority.

## Checklist branches

A branch starts from scratch: it copies no source checklist title, description, duration, date, assignment or classification. The source checklist remains linked to its child task, and the child's structural parent is the source checklist's owning task. Editing cannot move that branch to a different parent.

Branch dates must fit the source checklist's parent task date window. Each recalculation validates the calculated child dates and explicitly entered child dates against the parent's manual boundaries when set, otherwise the parent's current calculated boundaries **before** the new run. This prevents a branch from silently enlarging its parent's allowed dates. Existing working-calendar, dependency and exact manual-date rules still apply; impossible manual schedules can return their existing conflict errors before the branch-window error. Dates use the existing working-day finish-boundary convention.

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
