# App-wide assignee search and task acknowledgement

Current workflow additions and deliberate request/response changes are documented in [the workflow API contract](workflow-api-contract.md).

11 November 2026 · backend 1.4

Assignee selection uses **app users**, and becoming responsible for a task requires the selected person's explicit acceptance. Accepting a pending task assignment also joins its workspace and project.

## Existing discovery and membership flow

Search with `GET /identity/discovery/{workspaceId}?q=...&offset=0&limit=30`. The workspace UUID authorizes discovery; the query searches opted-in, enabled users across the application, not just project/workspace members. A matching enabled profile belonging to the authenticated caller is also returned when that caller has opted out; this permits self-selection without publishing their profile to anyone else. Workspace discovery authorization still applies, and the personal privacy setting is never changed by search. Existing workspace discovery settings, current membership, query validation, pagination and public profile allowlists apply. Do not use the administrator user list or project assignment-members directory as the assignee candidate search.

Discovery returns a **user UUID**. Send it in `task.assigneeUserIds` on canonical task creation or wizard editing, or `assigneeUserIds` on the standalone assignment action. `[]` intentionally removes selections; omission on wizard edit preserves them. Existing `assigneeMembershipIds` remains a compatibility input. Never submit both selectors; membership UUIDs and user UUIDs are distinct identities. Reportee selection remains `reporteeMembershipId` and is not changed by this assignee contract.

A task manager can persist a pending offer for any enabled app user, including a person outside the workspace/project. No membership or role is created. Missing or disabled recipients return `400 ASSIGNEE_UNAVAILABLE`. The recipient can read their limited offer metadata and decline without membership. Accepting a valid pending offer atomically creates or reactivates missing workspace/project memberships using their protected Member roles. Active memberships and roles are preserved. Separate invitation acceptance is unnecessary. Declining creates no memberships; membership alone is never proof of task acceptance.

## Assignment requests

Every newly selected person, including the task creator selecting themselves, receives a `PENDING` assignment request. It does not grant assignee visibility or execution authority. Independent reportee or administrative permissions retain their existing meanings; pending status does not remove rights the person independently has.

| State       | Meaning                                                          |
| ----------- | ---------------------------------------------------------------- |
| `PENDING`   | Responsibility was offered; no acknowledgement yet.              |
| `ACCEPTED`  | The named authenticated recipient explicitly accepted this task. |
| `DECLINED`  | The named authenticated recipient declined.                      |
| `CANCELLED` | The task manager removed the offer or assignment.                |

Retaining an unchanged pending/accepted selection does not send a new request or erase acceptance. Removing it cancels rather than deletes its record. Selecting a previously declined/cancelled person again creates a new pending revision and requires fresh acceptance. Accepted audit events remain historical facts even after cancellation. Old acceptance retries cannot reactivate a cancelled or newer request.

### Read requests

`GET /projects/{projectId}/assignment-requests?offset=0&limit=30` returns the signed-in person's pending offers for that project. A recipient with an offer can use this endpoint without workspace/project membership or accepted task access; only their own pending offers are returned. Active projects, workspaces and enabled recipient accounts are required. The response is `{ items, nextOffset }`; each item includes assignment UUID, user UUID/display name, task UUID/title, state, revision and nullable `decidedAt`.

A task manager can add `taskId={taskUuid}` to inspect all request states for that task. This supplies selected-person labels and consent status for the task form without turning the project member directory into candidate search. Follow pagination. It does not expose credentials, email addresses, numeric keys or unrelated task content.

### Accept or decline

`POST /projects/{projectId}/tasks/{taskId}/assignment-decision`:

```json
{
  "decision": "ACCEPT",
  "expectedRevision": 1,
  "idempotencyKey": "accept-assignment-example-0001"
}
```

Use `DECLINE` to decline. Revision belongs to the assignment request, not the task. The recipient is taken from the authenticated session; there is no selectable recipient field. Managers cannot accept on someone else's behalf. A successful response includes `id`, `taskId`, `status`, incremented `revision` and `decidedAt`.

The XState transition, current membership/identity checks, status/timestamp, audit event, saved retry result and delivery intent share one transaction. Concurrent accept/decline decisions have one winner. Stale or cancelled requests reject decisions; identical retries reuse their outcome only for the same request revision. Disabled users cannot decide or replay. Acceptance retries recheck active workspace/project access and never restore revoked membership. New pending acceptance grants membership in the same transaction as assignment history, retry results and delivery intent. A recipient without membership may still decline.

## Permissions and frontend behavior

Only `ACCEPTED` assignment grants assignee-based task visibility, checklist execution, branching, related change-request access and task activity visibility. Pending/declined/cancelled rows must not appear as active assignees on operational board/tree filters or schedule visibility. Selected identities in editable metadata are not an authorization signal; use actual consent status and current capabilities.

The frontend flow is: search app users → save task metadata/assignment requests → show Pending acceptance → let the named person accept (joining workspace/project automatically) or decline → refresh task views and capabilities. Do not display selected people as officially responsible before acceptance. Pending offers are reachable through assignment-request notifications and the pending-request list, without granting access to the full task or its files. When opening a `TASK_ASSIGNMENT_REQUESTED` notification, load the recipient offer UI using its project/task UUIDs; a TASK destination does not authorize the normal task-detail endpoint. No task form field, project invitation acceptance or optimistic client update can impersonate task acknowledgement.

## Database and rollout

Prepared migration `0012-task-assignment-consent` adds status, revision and decision timestamp to the existing `task_assignees` table and extends its readonly UUID projection. Prepared migration `0013-app-wide-task-offers` removes only the assignment-to-project-membership composite foreign key so pending offers can reference non-members; project/task scope and user foreign keys remain intact. The application still has exactly 41 tables. Rollback restores the foreign key and safely refuses when non-member offers remain, without deleting consent history. Existing SQL assets 1–9 and numeric migration 0010 are unchanged. Synchronization remains disabled.

The user confirmed this is a fresh application and historical data compatibility is not required. Existing rows, if present in a disposable upgrade test, become pending; no acknowledgement is invented. No migration is applied to an existing application database by this work. Consent schema verification uses fresh testcontainers only; rollout remains a separate operation.
