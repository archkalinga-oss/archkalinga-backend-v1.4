# Change requests: frontend integration handoff

Agreed with the user on 2026-12-03. This replaces the former specialist-review/checklist-based change-request UI and lifecycle. The existing list and single-request detail navigation should remain; comments and files belong inside a request detail.

## Business behavior

A request belongs to exactly one task. An accepted assignee creates it for that task's reportee. A reportee who is not also an accepted assignee creates it for the parent task's reportee. A root reportee without an assignee role cannot raise above the root. Legitimate dual-role assignees can create and handle requests on their own task.

One UUID identifies the request throughout its journey. Only its current responsible reportee can raise it one level, propose a solution, require work or close it. At the top, further escalation is unavailable. A proposed answer returns to the preceding reportee; that person adds their explanation and passes it down one level. A receiving reportee may mark additional implementation work required before passing the answer down. The original requester finally accepts it or returns it to the first reportee with a reason. Intermediate reportees may also return an inadequate answer to the next recorded level above them.

Comments and edits do not change the workflow status. Request decisions never submit, accept, reopen or complete actual task/checklist execution. No specialist assignment/review UI remains. Previously stored specialist reviews and checklist links are retained in storage as historical data, but grant no current request access and are absent from the new response contract.

## Statuses and actions

| API status            | Display                   | Meaning                                                       |
| --------------------- | ------------------------- | ------------------------------------------------------------- |
| `OPEN`                | Open                      | Awaiting its first reportee, or reopened by its requester.    |
| `ESCALATED`           | Escalated                 | Raised/returned to a higher recorded reportee.                |
| `AWAITING_WORK`       | Awaiting work             | A solution explicitly requires work.                          |
| `RESOLUTION_PROPOSED` | Resolution proposed       | Answer moving down the chain, awaiting the next confirmation. |
| `RESOLVED`            | Resolved                  | Original requester accepted the answer.                       |
| `CLOSED`              | Closed without resolution | Ended without an accepted solution; reason required.          |

Use every boolean from `GET .../:requestId`'s `capabilities` as the authority for showing/enabling a command. Do not infer authority from workspace/project administrator roles, list visibility, task ownership alone or a locally reproduced state machine.

| Capability/command   | Button                   | Result                                                                                                                  |
| -------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `ESCALATE`           | Raise to next reportee   | Move responsibility one task level upward.                                                                              |
| `REQUIRE_WORK`       | Work required            | Persist the work requirement; at least one required task must be completed before proposing a solution.                 |
| `PROPOSE_RESOLUTION` | Propose solution         | Record the answer and return responsibility one recorded level downward.                                                |
| `PASS_DOWN`          | Pass solution down       | Add the receiving reportee's explanation and return one more level.                                                     |
| `ACCEPT`             | Accept solution          | Original requester confirms success; request becomes resolved.                                                          |
| `RETURN`             | Return for clarification | Send an inadequate proposed solution back one recorded level upward.                                                    |
| `CLOSE`              | Close without resolution | Record why no accepted solution is possible; requester is notified.                                                     |
| `REOPEN`             | Reopen request           | Original requester restarts at the first reportee. Existing decisions remain in history.                                |
| `TRANSFER`           | Take over request        | Current live task reportee explicitly replaces a former reportee at the current level, preserving before/after history. |

All commands require a nonblank explanation (`reason`). The work requirement survives escalation, returning answers and reopening; do not offer a button that silently clears it. A comment is not a workflow command.

## API reference

All paths below begin `/projects/{projectId}`; all identifiers are public UUID strings. Use the existing authenticated API client and its bearer/cookie handling. Authoritative schemas: `docs/openapi.json` in this backend, generated from controllers/DTOs and the deliberately updated selected response contract.

### Create

`POST /change-requests/tasks/{taskId}`

```json
{
  "title": "Revise beam detail",
  "reason": "The detail conflicts with the approved opening",
  "impactType": "SCOPE",
  "priority": "NORMAL",
  "proposedChanges": "Provide a corrected detail",
  "costImpact": null,
  "timeImpactDays": null,
  "documentIds": [],
  "idempotencyKey": "a-client-generated-unique-key"
}
```

Returns `{ "requestId": "<uuid>", "revision": 1 }`. The recipient is chosen by the server, never by an arbitrary user picker. `checklistItemId`, reviewer fields and nested task writes are rejected. `impactType`: SCOPE/TIME/COST/QUALITY/OTHER. Priority: LOW/NORMAL/HIGH/URGENT. Title 1–300, reason 1–10000 and proposedChanges 1–20000 characters, after trimming. Documents must belong to the same task.

### List and detail

`GET /change-requests?taskId=<uuid>&status=OPEN&offset=0&limit=50&sortBy=updatedAt&sortOrder=desc&search=beam`

Filters are optional. Defaults: offset 0, limit 50, sortBy createdAt, sortOrder desc; maximum limit 100. Sort fields: createdAt/updatedAt/title. Response `{ items, hasMore }`. Never assume a project member can see every request.

`GET /change-requests/{requestId}` returns the request fields plus:

```json
{
  "route": [
    { "taskId": "<origin-task-uuid>", "userId": "<first-reportee-uuid>" },
    { "taskId": "<parent-task-uuid>", "userId": "<higher-reportee-uuid>" }
  ],
  "currentLevel": 1,
  "currentResponsibleUserId": "<higher-reportee-uuid>",
  "workRequired": false,
  "resolution": null,
  "closureReason": null,
  "resolvedByUserId": null,
  "resolvedAt": null,
  "linkedTasks": [],
  "capabilities": {
    "ESCALATE": true,
    "PROPOSE_RESOLUTION": true,
    "REQUIRE_WORK": true,
    "PASS_DOWN": false,
    "ACCEPT": false,
    "RETURN": false,
    "CLOSE": true,
    "REOPEN": false,
    "TRANSFER": false
  }
}
```

This is a partial detail example; retain the other documented title/reason/impact/date/UUID/revision fields. `route` records reportee levels; it excludes the original requester. `currentLevel = -1` means responsibility has returned to the requester. Closed requests also use -1. Route entries snapshot people and tasks. If the current reportee changes, display the pending takeover action from server capabilities. Do not rewrite route entries locally. History retains earlier people and answers even after takeover.

`resolvedByUserId` identifies the author of the latest proposed/passed-down explanation; for new requests, `resolvedAt` is set only after requester acceptance. Prepared upgrades retain previous decision timestamps on legacy requests, so always determine accepted resolution from `status`, not the presence of a timestamp. `resolution` is the latest explanation, not the whole history. The message/activity history preserves preceding explanations.

### Commands

`POST /change-requests/{requestId}/commands`

```json
{
  "action": "PROPOSE_RESOLUTION",
  "reason": "Use the revised detail attached to this request",
  "expectedRevision": 3,
  "idempotencyKey": "another-client-generated-unique-key"
}
```

Returns `{ requestId, status, revision, currentResponsibleUserId, currentLevel }`. Refetch detail and affected lists after success. Legacy ASSIGN_REVIEWER/REVIEW/RESOLVE/SUBMIT_REVISION actions and decision/reviewer/proposedChanges command fields are rejected.

### Required and contextual tasks

Create work through the existing single-task form: `POST /task-submissions`. Both ordinary and branch task creation support these optional top-level fields:

```json
{
  "relatedChangeRequestId": "<request-uuid>",
  "requiredForResolution": true,
  "idempotencyKey": "unique-task-create-key",
  "task": {
    "title": "Produce corrected detail",
    "assigneeUserIds": ["<uuid>"]
  },
  "checklists": [{ "localId": "design", "title": "Submit corrected detail" }]
}
```

Only the current responsible reportee can attach a new task, while the request is open/escalated/awaiting work. Normal task-creation permissions still apply. Several tasks may relate to one request; each task relates to at most one request. `requiredForResolution=false` (default) means context only. `true` requires a related request and automatically puts it into Awaiting work. The linked task and request revision/history/delivery are committed atomically.

Required tasks must reach normal derived DONE through accepted executable work, including their branches. Merely creating, submitting or deleting work is insufficient. Deleted required tasks remain blockers. When all required tasks complete, refetched capabilities enable proposing/passing down/accepting the answer; completion never automatically resolves the request. Reopening work before confirmation disables those actions again.

`linkedTasks` contains `{ taskId, requiredForResolution, completed }`. A request link does not grant permission to open/edit that task; handle its own 404/permission boundary normally. `GET /task-submissions/{taskId}` returns top-level `relatedChangeRequestId` (nullable) and `requiredForResolution`. These links are immutable after creation. PATCH may omit them or echo their unchanged values; changing/unlinking/downgrading returns `REQUEST_TASK_LINK_IMMUTABLE`.

After creating related work, invalidate the request detail: its revision increments. Do not reuse its previous expectedRevision.

### Discussion, files and impact

Existing endpoints remain:

- `GET /change-requests/{requestId}/messages?offset=0&limit=50` (ascending chronology; array response).
- `POST /change-requests/{requestId}/messages` with `{ body, expectedRevision, idempotencyKey }`.
- `PATCH /change-requests/{requestId}/messages/{messageId}` with `{ body, expectedRevision, idempotencyKey }`; revision belongs to the message, `body:null` tombstones it and its files. Author permission is required.
- `POST /change-requests/{requestId}/files` with body/expectedRevision/idempotencyKey/fileName/contentType/bytesBase64.
- `POST /change-requests/{requestId}/files/multipart` with `payload` JSON string containing the message fields, and binary `file`; maximum 10 MiB.
- `GET /change-requests/files/{attachmentId}/content` is an authenticated binary response; do not treat it as JSON.
- `GET /change-requests/{requestId}/impact-map` remains a task/document projection; there is no checklist request node.

System command messages provide chronological explanations. The immutable activity log is authoritative for route/decision history. Use the existing paginated `GET /activity` response and its `reason` field for original request command explanations; filter by the request resource UUID and load older pages as needed. Request activity is participant-filtered before pagination, including for project administrators and unvisited ancestors. Adding messages/uploads does not increment the request revision or change its status. Message edits increment the message's own revision. Final requests reject new messages/uploads until reopened.

## UI and recovery

Keep a list with status/task/title/search filters and a single detail page. Show task, original requester, current responsible person, route, current explanation, linked work, comments/files and permitted actions. Prefer business labels above to raw command names. Resolve user labels only through existing authorized sources; display a neutral fallback when a historical person is unavailable.

Keep one idempotency key and identical payload for a retry of the same intent. A changed explanation/action gets a new key. Refresh after a stale revision (`STALE_REVISION` or the existing revision error vocabulary) and ask the user to review the current state before resubmitting their preserved draft. Never automatically replay a different command against a newer revision.

Handle `REQUEST_WORK_INCOMPLETE` (409) by refreshing linked work and showing what is unfinished; `REQUEST_ACTION_FORBIDDEN` (403) by refreshing capabilities; `AUTHORIZATION_CHANGED_RETRY` (409) by refreshing responsibility and retrying only the unchanged intended operation with current authorization; `IDEMPOTENCY_KEY_REUSED` (409) as a changed-payload retry error. Treat 404 as unavailable/no current access, not permission to query another project. Validation errors retain the existing normalized `{ error: { code, ... } }` shape.

## Integration acceptance

1. An accepted assignee raises on a task; checklist and specialist controls are absent.
2. A reportee raises on their task to its parent's reportee.
3. One request goes through at least three reportee levels; an unvisited ancestor cannot read it.
4. Root proposes; each lower reportee passes it down; original requester confirms or returns it.
5. Comments preserve status; obsolete commands and unauthorized actors fail.
6. Work required persists through escalation. Several required/context tasks can be created from the request. Required work blocks confirmation until accepted completion; context work does not.
7. Refetch after related task creation avoids stale request revisions. Existing task links round-trip and cannot be replaced through edit.
8. Closure has a reason, notifies the requester and remains distinct from accepted resolution. Reopen preserves previous history.
9. Current reportee replacement requires explicit takeover; old/new history is retained and old authority is revoked.
10. Changed access is enforced on read, list, messages, files, notifications and retries. Concurrent conflicting decisions produce one success, one stale response and one committed transition.
11. JSON/base64 and multipart files round-trip through the same permissions with byte verification and no private/numeric identity fields.

## Environment and verification boundary

The backend adds prepared migration 0014 after 0010–0013; exactly 41 application tables remain. Do not run migrations on the existing application database. Integration must use Testcontainers-created disposable databases and fake/local storage/email adapters. Do not deploy, send real provider tests or mutate a real bucket.

Backend focused compiled HTTP tests cover multi-user routing/return/acceptance, required work, rejection/rollback, notification routing and reassignment. The full verification results are recorded in `docs/progress.md`; frontend browser integration must record its own actual results rather than infer them from backend HTTP tests.
