# Frontend API integration contract

Current workflow additions and deliberate request/response changes are documented in [the workflow API contract](workflow-api-contract.md).

ArchKalinga backend 1.4 · updated 11 November 2026

Use this guide for integration behavior and [openapi.json](openapi.json) for exact wire types. The [endpoint reference](frontend-api-endpoints.md) indexes all operations, authentication requirements, request schemas, query names and successful responses. This contract covers users, workspace/project foundations, tasks, checklists, scheduling, documents, change requests and notifications. Task creation examples use the canonical wizard submission.

The frontend product and implementation plan is [Frontend app simplification contract](frontend-app-simplification-contract.md). It explains why the shared one-task form is central, how actions and derived views remain distinct, and how to deliver the frontend changes safely.

## Contract authority and connection

- Configure the API origin per environment. Routes below are relative to that origin; there is no `/api` prefix on business routes.
- The running server exposes Swagger UI at `/api/docs` and OpenAPI JSON at `/api/docs-json`. The checked-in `docs/openapi.json` and served contract are generated together. Build/restart the API after contract changes.
- Generate frontend request and response types from OpenAPI. Keep operation IDs as contract identifiers even when their historical controller names differ from current source names.
- Successful responses are the operation's documented JSON object, array, binary response or event stream. There is no universal `{ data }` envelope. POST commonly returns 201, including command endpoints; use each operation's documented success status.
- Public identities are UUID strings. A membership ID and user ID identify different resources. Never send numeric database identities. Revisions, ranks, counts and progress are numeric values, not identities.
- JSON bodies reject unknown fields. Do not spread cached response objects into mutation bodies. Send JSON numbers for numeric DTO fields. Omitted properties and explicit `null` have different meanings; only send `null` where the request schema permits it.
- Dates for scheduling are `YYYY-MM-DD` business dates. Timestamps are date-time strings. Preserve their distinction rather than converting business dates through local midnight.
- Keep separate request and response types. In particular, task/checklist `durationDays` in the reviewed detail responses is `string | null`, while creation/edit inputs use integer numbers. Convert deliberately in form adapters; do not rewrite the API types to conceal this difference.

## Authentication and session lifecycle

1. POST `/identity/sessions/login` with the documented login DTO and browser `credentials: 'include'`.
2. Handle the response union: `{ otpRequired: true, challengeToken }` requires POST `/identity/sessions/validate-otp`; a completed login returns `{ accessToken, expiresIn, csrfToken }` and sets refresh/CSRF cookies.
3. Send `Authorization: Bearer <accessToken>` on protected operations. Cookies alone do not authenticate task or project requests.
4. Refresh using POST `/identity/sessions/refresh`, `credentials: 'include'`, and `X-CSRF-Token: <csrfToken>`. The browser origin must equal the configured frontend origin. A successful refresh rotates the tokens/cookies; replace both the in-memory access and CSRF tokens.
5. After a page reload, POST `/identity/sessions/bootstrap` with credentials to recover `{ csrfToken }` from a valid session, then refresh. Bootstrap also validates the browser origin.
6. Serialize concurrent refresh attempts in the client. On an unrecoverable 401, clear the client session and return to login. Use logout/logout-all to revoke sessions and clear cookies.

The refresh and CSRF cookies are HttpOnly, `SameSite=Strict`, scoped to `/identity/sessions`, and Secure in production. Read the CSRF token from the response, not `document.cookie`. Frontend/backend deployment must accommodate this cookie policy; `credentials: 'include'` alone does not override SameSite restrictions. Do not put access tokens in URLs. Password changes, two-factor configuration and administrative actions have their own DTOs and authorization requirements; use the endpoint reference.

## Load project context before task forms

Fetch the signed-in profile, accessible workspaces/projects and project configuration for status/classification/reportee controls. **Search assignee candidates app-wide** with `GET /identity/discovery/{workspaceId}?q=...&offset=...&limit=...`; its workspace parameter authorizes discovery rather than restricting results to members. Preserve discovery opt-in/settings and privacy restrictions. Store selected user UUIDs in `task.assigneeUserIds`. Project `assignment-members` is a scoped membership lookup, not candidate search. `reporteeMembershipId` remains a project membership UUID.

Save pending offers for enabled app users even without workspace/project membership; assignment never silently enrols them. Recipients may read and decline their own offers without membership. Explicit per-task acceptance atomically joins the workspace and project using standard Member roles wherever membership is missing or inactive; active roles are preserved. Separate invitation acceptance is unnecessary. This also applies to self-selection. Show Pending acceptance until the named recipient accepts. See [app-wide search and assignment acknowledgement](task-assignment-consent.md) for exact request/list/decision APIs and recovery.

Use returned task `capabilities` and checklist action capabilities to show available controls and reasons. These are current UI hints; every mutation rechecks access, assignment, workflow state and current reportee authority. A stale screen may receive 403 or 409 after a capability was displayed.

## Task creation and editing: one wizard

**POST `/projects/{projectId}/task-submissions`** is the supported task creation API. POST `/projects/{projectId}/tasks` is retired and returns 404. Send the whole wizard once; do not create a task and then repeat its initial checklist/dependency/document writes separately.

A valid JSON example with two checklist entries and their dependency:

```json
{
  "idempotencyKey": "1a475e18-9fa7-4a2e-b129-bb83825e0161",
  "task": {
    "title": "Prepare architectural drawings",
    "description": "Prepare and review the drawing set.",
    "assigneeUserIds": [],
    "durationDays": 5,
    "earliestStartDate": "2026-11-02"
  },
  "checklists": [
    { "localId": "draft", "title": "Prepare draft", "durationDays": 3 },
    {
      "localId": "review",
      "title": "Review drawings",
      "durationDays": 2,
      "deliverables": [
        {
          "name": "Reviewed drawing set",
          "description": "Final reviewed drawings"
        }
      ]
    }
  ],
  "dependencies": [
    {
      "predecessor": "draft",
      "successor": "review",
      "type": "FS",
      "lagDays": 0
    }
  ],
  "taskDependencies": [],
  "starterDocuments": []
}
```

Empty assignees are valid input; populate app user UUIDs in `assigneeUserIds` when requesting assignments. Selected people remain pending until they acknowledge the task. The reportee defaults to the actor; optional `reporteeMembershipId` selects an active project member. The wizard also accepts optional task type, priority, severity, labels, rank and all scheduling inputs. It does not accept `reporteeUserId`, lifecycle stage or progress percentage. Use [the shared task wizard contract](task-wizard-contract.md) for the complete related-data list, PATCH editing, collection replacement and branch rules.

| Field               | Integration rule                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `idempotencyKey`    | Required string, 8–200 characters. Generate once per intended submission and retain through retries.                                                                                        |
| `task`              | Required. Title 1–300 characters. Description accepts a string or validated rich-text `doc` JSON; maximum 20,000 characters including serialized rich text.                                 |
| `checklists`        | Defaults to `[]`; at most 100, possibly lower by deployment configuration. Each local ID is unique and matches `[a-zA-Z0-9_-]{1,80}`; title 1–1,000, description at most 10,000 characters. |
| `deliverables`      | Checklist output definitions, at most 25 per entry. Name 1–160, description at most 4,000 characters. These are definitions, not uploaded evidence.                                         |
| `durationDays`      | Optional on creation task/checklist; integer 1–10,000. Scheduling dates are optional date-only strings.                                                                                     |
| `dependencies`      | Up to 1,000 checklist edges referring to this request's local IDs. No missing IDs, self edges, duplicate edges or cycles.                                                                   |
| `taskDependencies`  | Up to 100 predecessor edges using existing project task UUIDs.                                                                                                                              |
| Dependency type/lag | `FS`, `SS`, `FF`, `SF`; `lagDays` integer −10,000 to 10,000, default 0. Negative integer lag is supported.                                                                                  |
| `starterDocuments`  | Up to 100 definitions; upload or reference existing deliverable evidence as described below.                                                                                                |
| `branchFrom`        | Optional `{ checklistItemId, expectedRevision }`; revision belongs to the source checklist item. Requires nonempty `checklists`; `task.parentTaskId` is not accepted.                       |

The 201 response schema is `TaskCreationController_createTask`:

```ts
// Envelope only; use the OpenAPI-generated type for the full current task.
type CreationEnvelope<CurrentTask> = {
  receipt: { taskId: string; runId: string };
  current: CurrentTask;
  replayed: boolean;
};
```

`receipt` identifies the original creation and scheduling run. `current` is a freshly authorized task projection, including checklist entries, children, assignments, revisions, capabilities and advisories; it can change between creation and replay. On success, navigate using `receipt.taskId`, cache the detailed `current` projection, and invalidate affected project lists/tree/board/schedule. Do not depend on `localId` being returned as a persistent identity; use returned checklist UUIDs for subsequent commands.

### Wizard uploads

Use `application/json` when no new file bytes are needed. For uploads use `multipart/form-data` with exactly one text field named `payload`, containing the same JSON DTO. Each `UPLOAD` starter document references one binary part by `fileKey`:

```ts
const payload = {
  idempotencyKey: crypto.randomUUID(),
  task: { title: 'Drawing review' },
  starterDocuments: [
    { mode: 'UPLOAD', name: 'Reference drawing', fileKey: 'drawing' },
  ],
};
const form = new FormData();
form.append('payload', JSON.stringify(payload));
form.append('drawing', selectedFile, selectedFile.name);
const response = await fetch(
  `${apiOrigin}/projects/${projectId}/task-submissions`,
  {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  },
);
```

Let the browser set the multipart boundary; do not set `Content-Type` manually. Do not send additional text fields. File keys must match the definitions exactly, without duplicate or unused parts. Do not include bytes/base64 inside wizard JSON.

`FROM_DELIVERABLE` instead requires `sourceAttachmentId`; optional `sourceTaskId`/`sourceDocumentId` must identify the corresponding authorized source when supplied. It does not accept a file part or `fileKey`. `UPLOAD` does not accept source reference fields. Source evidence is validated server-side.

Default bounds: 2 MiB JSON payload, 25 files, 10 MiB per file, 100 checklist entries. Deployments may reduce these bounds. JSON and multipart payloads follow the same wizard validation; multipart parser failures may have different error codes from domain size errors. Ordinary JSON endpoints remain limited to 100 KiB, except the existing change-request base64 file upload route (14 MiB including metadata). Do not infer that every endpoint accepts wizard-sized JSON.

## Revisions, retries and conflicts

`expectedRevision` is an optimistic concurrency precondition, not a timestamp. Send the revision of the exact resource named below. Read the request DTO for whether an idempotency key exists; unknown extra fields are rejected.

| Mutation                                                  | Revision to send                                                       |
| --------------------------------------------------------- | ---------------------------------------------------------------------- |
| Task edit, assignment, reportee, structure/classification | Task `revision`                                                        |
| Recipient assignment decision                             | Assignment offer `revision` from recipient offer context               |
| Checklist edit, command, review note, branch              | Checklist item `revision`                                              |
| Task reopen batch                                         | Each selected checklist item's `revision` in `items[]`                 |
| Comment edit                                              | Comment `revision`; this DTO has no idempotency key                    |
| Scheduling item inputs and restoring recorded item inputs | The target task/checklist item `revision`                              |
| Dependency edit/delete, calendar edit/recalculation       | Project schedule input revision; calendar read exposes `inputRevision` |
| Project planning changes                                  | Project `revision`; read that operation's DTO                          |

The project `revision`, project `scheduleInputRevision`, calendar's own revision and schedule run ID are distinct. Refetch the relevant resource after changes instead of incrementing an assumed shared counter.

For operations that accept `idempotencyKey`, preserve the same key, body and file bytes after a timeout or lost response. A matching saved request reuses its result after current authorization checks. Reusing a key with different content returns `IDEMPOTENCY_KEY_REUSED`. Generate a new key for an intentional new operation or revised user intent. Do not retry non-idempotent edits blindly after an ambiguous network failure: refetch first. A replay may retain the original receipt while returning fresh `current` data; do not assume all endpoints return byte-identical bodies or expose `replayed`.

On `STALE_REVISION` (409), refetch, show the changed state, and reconcile the user's input before a new submission. Do not silently replace the revision and resubmit an acceptance, deletion or overwrite. For an uncertain outcome on a keyed operation, retry the original request first to determine whether it already committed.

## Checklist execution, review and branching

POST `/projects/{projectId}/checklist/{itemId}/commands` accepts `action`, checklist `expectedRevision`, `idempotencyKey`, and the action-specific optional fields `note`, `targetStatusId`, `rank`, `placement`. Use project configuration UUIDs for target statuses.

| Action     | Workflow purpose / authority                                                                                                                                |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MOVE`     | Current assignee moves executable work between permitted TODO/IN_PROGRESS statuses. It cannot complete work or bypass active review.                        |
| `SUBMIT`   | Current assignee submits TODO/IN_PROGRESS work for review; creates a submission snapshot.                                                                   |
| `ACCEPT`   | Current owning reportee accepts the active review; work becomes DONE.                                                                                       |
| `REJECT`   | Current owning reportee resolves the active review back to an allowed active status.                                                                        |
| `WITHDRAW` | Current assignee withdraws the active review back to an allowed active status.                                                                              |
| `REOPEN`   | Current owning reportee explicitly reopens accepted DONE work to IN_PROGRESS. Accepted evidence/submission history stays immutable.                         |
| `PLACE`    | Reorders an item through the command path. Use `placement: { beforeItemId: UUID-or-null }`; permissions/state are checked separately from definition edits. |

Placement is project-column-wide: `beforeItemId` can refer to a visible executable checklist under any parent task in the same status column; `null` places the card at the end. The moved card requires PLACE authority (its assignee or owning reportee), while the anchor only requires task visibility. Reordering preserves parent ownership, workflow status and submission history, including Review and Done. If supplied for PLACE, `targetStatusId` must equal the current status. Invalid, deleted, branched, inaccessible or wrong-column anchors return NOT_FOUND. Shared rank also determines each parent task's relative checklist order. Rank changes on neighboring cards increment their revisions; reload the board after placement and refetch stale revisions before retrying. The actor/project lock, placement normalization, revisions, history and saved result are in one transaction.

Use capabilities and the server's action validation for exact status/permission eligibility. Do not implement acceptance by PATCHing a status. Definition edits use PATCH `/checklist/{itemId}`; that DTO accepts title, description, rank or deleted plus revision and has no idempotency key. Review notes use their separate endpoint and keyed DTO. History endpoints expose submission snapshots and paginated histories; do not overwrite these with the current task model.

Wizard branching is preferred when the child needs the full creation form. The standalone POST `/projects/{projectId}/checklist/{itemId}/branch` is now a JSON alias using the same full `TaskSubmissionDto`, including matching `branchFrom`; it returns the same submission envelope. Both require child checklist work and an explicit title. Neither copies source checklist information; branch dates must respect explicit manual bounds on the source checklist’s owning task; calculated parent envelopes follow descendant work. A branched source is a marker for its child task and cannot itself be executed. Progress is derived and branch work is counted once; render returned stages/percentages rather than writing or summing them independently.

## Lists, tree, board and search

GET `/projects/{projectId}/tasks` and GET `/projects/{projectId}/views/{kind}` (`tree` or `board`) support `offset` (default 0), `limit` (default 30, maximum 100), `stage`, `statusId`, `taskTypeId`, `priorityId`, `severityId`, `labelId`, `assigneeUserId`, `assigneeMembershipId`, `search`, `sortBy` (`rank`, `title`, `createdAt`) and `sortOrder` (`asc`, `desc`). Other list endpoints can have different pagination defaults; use their schemas.

Status filtering ignores deleted checklist entries and non-executable branch markers. Separate GET `/projects/{projectId}/search` accepts `q`, `offset`, `limit`; it does not accept the task-view filters. Keep list/tree/board/search/detail adapters and cache entries separate: they are different response projections. Follow each response schema for its pagination metadata; do not assume every list has a total count.

## Scheduling

Load GET `/projects/{projectId}/schedule/calendar`, GET `/projects/{projectId}/dependencies` and the appropriate scheduling result/run endpoints for the schedule screen. Use returned input revisions and run IDs. Schedule item and dependency route `kind` values are `task` or `checklist`.

- PUT `/schedule/items/{kind}/{id}` requires revision, key, integer duration, all three nullable override dates and a reason. This is a full scheduling-input DTO, not a partial PATCH.
- POST `/schedule/dependencies/{kind}` requires predecessor/successor UUIDs, type, integer lag, project input revision and key.
- DELETE `/schedule/dependencies/{kind}/{id}` also requires a **JSON body** containing `expectedRevision` and `idempotencyKey`. Ensure the HTTP client sends DELETE bodies.
- Calendar, planning, preview and recalculation operations use their indexed DTOs. A preview is not a committed scheduling run.

Refetch schedule results after a committed input change. Schedule advisories such as `UNFINISHED_PREDECESSOR`, `BEFORE_PLANNED_START`, `PLANNED_FINISH_PASSED` and `DEADLINE_RISK` are displayable guidance; they are not substitutes for command eligibility or authoritative validation.

## Documents, change requests and notifications

For the task-only change-request statuses, upward reportee routing, downward confirmation, required task links and capability-driven UI, use [the current change-request handoff](change-request-frontend-handoff.md). The previous specialist workflow is superseded.

Use the endpoint index and exact operation schemas for document definitions, attachment uploads/downloads, change-request creation/commands/messages, and notification actions. These have distinct request shapes; the wizard upload DTO is not a generic upload DTO. Create definitions before adding their later files where the operation requires a definition UUID. Preserve accepted evidence and use the API's reference/history operations instead of mutating historical snapshots.

For binary content endpoints, inspect status before reading the body as a Blob. Failed downloads return normalized JSON errors, not file bytes. Attachment access is authenticated; never construct storage bucket URLs from API IDs.

GET `/notifications/events` returns `text/event-stream` and requires bearer authentication. Use a streaming client capable of sending the Authorization header; a plain browser `EventSource` cannot supply that header. Treat live events as a signal to reconcile authoritative list/summary data. Reconnect after refreshing credentials and handle stream termination; do not assume a durable replay cursor merely because SSE frames contain IDs.

## Errors and recovery

Normalized JSON error shape:

```json
{
  "error": {
    "code": "STALE_REVISION",
    "requestId": "4a480be9-4fa0-40ac-bf4e-506049ac27bd"
  }
}
```

`details` is optional and depends on the code. Validation issue details are not guaranteed on wizard failures. Display a safe fallback when details are absent. Keep the request ID for support; do not parse human-readable messages or database errors.

| Response                                                                     | Frontend behavior                                                                                                                   |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 400 `VALIDATION_FAILED`, invalid submission/graph codes                      | Correct form input; do not retry unchanged invalid data.                                                                            |
| 401 authentication/session codes                                             | Attempt the coordinated refresh flow once where appropriate; otherwise return to login.                                             |
| 403 permission/CSRF codes                                                    | Refresh current access/context or restore the session flow; do not repeatedly submit the same forbidden action.                     |
| 404 `NOT_FOUND`                                                              | Remove stale navigation/cache references or show unavailable content.                                                               |
| 409 `STALE_REVISION`, `IDEMPOTENCY_KEY_REUSED`, workflow/reference conflicts | Refetch and reconcile; preserve the original key only for an unchanged retry.                                                       |
| 413 size errors                                                              | Reduce the payload/files; distinguish the advertised domain limits from transport limits.                                           |
| 429 `RATE_LIMITED`                                                           | Back off and honor any retry information supplied; do not assume a universal fixed quota or guaranteed Retry-After header.          |
| 500 `REQUEST_FAILED`, 503 `DATABASE_BUSY`                                    | Show a recoverable failure. Retry keyed operations unchanged with bounded backoff; reconcile ambiguous outcomes for unkeyed writes. |

Handle unknown future codes by status and a generic safe message. Operation error schemas list shared error responses; they are not a promise that every code occurs on every operation.

## Frontend acceptance checklist

- Login with and without OTP; reload/bootstrap/refresh; concurrent expired-token requests; logout and revoked membership.
- Wizard JSON and multipart with matching file keys, no duplicate submission on timeout, invalid fractions and oversized payload feedback.
- Stale task/checklist/schedule revisions with user reconciliation; unchanged replay and changed-payload key conflict.
- Assignee execution, current reportee review/reopen, rejected permissions, immutable accepted history and non-executable branch markers.
- Nonempty branching through both forms; correct detail/list/tree/board cache invalidation; deleted entries absent from status filters.
- Dependency creation/deletion including DELETE bodies, negative integer lag, refreshed schedule results and previews without commit assumptions.
- Authenticated downloads, notification reconnection and JSON error handling across success/error media types.

## Maintenance and verification

Run `npm run api:export` after controller/DTO changes, then `node scripts/generate-frontend-api-reference.mjs`. Validate with `npm run api:check`, `npm run serializers:check` and `node scripts/generate-frontend-api-reference.mjs --check`. Regenerate frontend types from the same OpenAPI revision. Review prose/examples when workflow, authentication, limits or retry semantics change; schema generation does not infer these rules.

The five task-readiness findings were fixed and covered by the previous verification run: 117 unit/privacy tests, seven script tests and 98 disposable PostgreSQL/Redis integration/API/worker tests. See [progress](progress.md) and [the resolved review](task-api-readiness-review.md) for that run's scope. This documentation does not imply production deployment or a new full-suite test run.

### Reopening accepted work — 14 November 2026

Send a nonblank `note` with checklist `REOPEN` commands and task-level reopening requests. The task-level DTO now requires this field. Checklist reopening returns work to canonical In progress; acceptance and evidence remain in immutable submission history. The transactional `CHECKLIST_REOPENED` activity records the trimmed note as `reason`. Authorized project activity items include nullable `reason` and public `resourceId`; use those fields to explain which work reopened. Other event types return a null reason. Existing activity visibility restrictions still apply.

Child creation is checklist branching only. The source checklist remains on its owning task and links to the child, whose parent is derived from that source. Creation/edit task inputs and move inputs reject `parentTaskId` (including null). Move requests contain only `expectedRevision` and `rank`, preserving ancestry. Task/form responses retain read-only `parentTaskId` for the tree.

### Recursive branch summaries — 18 November 2026

A branched source checklist remains a link on its owning task. Its public `effectiveStage` and `progress: { stage, percent }` follow the linked child task's recursively derived progress. Persisted source status fields stay null; `statusId` stays null/absent because a summary has no independent or custom workflow status. Read the derived stage, never treat null status identity as executable TODO work. Source capabilities reject MOVE, PLACE (including ordering within the same column), SUBMIT, ACCEPT, REJECT, WITHDRAW and REOPEN with BRANCHED_SOURCE_NOT_EXECUTABLE. Definition/rank edits remain locked; independent source schedule overrides fail BRANCHED_SOURCE_READ_ONLY. Edit the executable descendants or linked child task instead. Existing action retries can return their historical receipt without performing another action; current source stage is freshly derived. Refresh ancestor task details after descendant mutations. The checklist board continues to list executable cards only; task details retain the source marker and child navigation.

Recursive scheduling recalculates the whole project in the mutation transaction. Dependencies referring to a source resolve to the linked child's executable descendants, including nested branches. Source rows add no independent duration. Computed source dates match their linked child task; parent calculated envelopes expand/shrink with descendant dates instead of freezing the previous successful run's bounds. Explicit manual task dates remain hard constraints, and contradictory changes roll back their inputs, result pointer, history and retry receipt.

New calculations use `working-day-cpm/2`. Summary total float is the minimum executable-descendant total float; a summary is critical when that minimum is zero or negative. Summary early dates span descendant work; summary late dates shift that envelope by the minimum float, and free float is the minimum descendant free float. Flags on task/source summaries mean they contain critical work, not extra executable activities on the path. Gantt rows remain distinct UUID projections; do not sum source and child durations or count both as execution. A new successful run updates current results; explicit historical run reads remain unchanged. Re-fetch the current Gantt/affected schedule results after schedule mutations, using returned run/revision context rather than calculating criticality in the client.

Workflow-only checklist actions immediately change derived stage/progress but do not alter CPM inputs; they do not require a redundant new schedule run. Schedule input/dependency/calendar/structure mutations already recalculate atomically. Explicit POST `/projects/{projectId}/schedule/runs` remains available with the project input revision and an idempotency key.
