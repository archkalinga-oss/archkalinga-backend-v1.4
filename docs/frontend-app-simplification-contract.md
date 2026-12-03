# Frontend app simplification contract

Current workflow additions and deliberate request/response changes are documented in [the workflow API contract](workflow-api-contract.md).

ArchKalinga backend 1.4 · 9 November 2026

**Purpose:** simplify the whole application around a consistent way to define work, perform meaningful actions and inspect their results. Create and edit task are the central metadata experience. They manage one task at a time, using the same form for a root task and a task branched from a checklist.

This document is the frontend improvement plan and acceptance contract. It describes proposed frontend behavior against the implemented backend. It does not claim that frontend screens have already been changed. Exact HTTP schemas and permissions remain governed by [OpenAPI](openapi.json), the [API integration guide](frontend-api-contract.md) and the [task wizard contract](task-wizard-contract.md).

## 1. Core justification

The application becomes difficult to understand when users must visit separate forms to finish defining one task, or when each screen maintains its own interpretation of assignments, documents, status, dates and dependencies. A creation flow that captures only a title forces users into a second setup process immediately after saving. Separate parent-task and branch-task forms multiply the same decisions and validation rules.

The solution is a complete task form that owns the metadata needed to describe that task and its work. The same structure can be used at every depth of the task hierarchy. Users can supply the necessary information when creating work and return to the same place when that information changes.

Completeness is a capability, not a requirement to fill every field. Required task fields and business rules still apply, while optional sections remain optional. A straightforward task should be quick to create; more complex work can expose additional fields when needed.

This also establishes clear ownership. Tasks describe work and its checklist. Documents preserve definitions and exact file versions. Change requests describe proposed changes arising after task execution starts. The task form connects the relevant metadata without absorbing every lifecycle into one save operation.

**The governing rule:** edit core data in a consistent form, perform lifecycle decisions through explicit actions, and display authoritative calculations through views. Each has a clear purpose, even when they appear together on the task page.

## 2. The core ideas

| Idea                           | Frontend commitment                                                                                      | Why it simplifies the app                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| One task form                  | Share fields, sections, validation presentation and save handling between create and edit.               | Users learn one place to define and maintain a task.                              |
| One task per request           | Save the current task and its own metadata at one level.                                                 | The user can understand the scope and consequences of Save.                       |
| Same model at every depth      | Open that same form when branching from a checklist; add immutable source context.                       | Hierarchy does not introduce another task model or form.                          |
| Complete, optional metadata    | Offer assignments, classifications, checklist work, document definitions and scheduling inputs together. | Users can finish setup without a chain of follow-up saves.                        |
| Explicit business actions      | Keep submission, review, reopening, moving and placement identifiable as actions.                        | A metadata save cannot accidentally approve work or rewrite history.              |
| Derived views                  | Render progress, schedules, critical path and task trees from backend results.                           | Screens do not compete over the meaning of the same work.                         |
| Independent change requests    | Create and manage change requests in their own workflow, linked to the relevant task.                    | Planned work and changes proposed during execution keep distinct lifecycles.      |
| Shared navigation and identity | Different views open the same task, document or change request by UUID.                                  | Views become entry points to the same records instead of separate copies of them. |

“Recursive” means reusing this model as users navigate deeper into work. It does not mean submitting a whole project or multiple nested tasks in one request.

## 3. Separate records, actions and views

```mermaid
flowchart TD
    Task[Task and checklist metadata] --> Actions[Execution, review and structure actions]
    Documents[Document definitions and exact file versions] --> Actions
    Changes[Separate change-request records and decisions] --> Context[Related task context]
    Task --> Views[Progress, schedule, critical path and task tree]
    Actions --> Views
    Documents --> Context
    Views --> Detail[Shared task detail]
    Context --> Detail
    Detail --> Form[Shared task create/edit form]
    Form --> Task
    Form --> Documents
```

The diagram expresses product ownership, not a new API or a promise that every view recalculates after every action. Each screen must fetch the authoritative results appropriate to the operation. Change-request approval does not itself complete checklist work or establish accepted task evidence.

The frontend must never expose progress percentage, calculated criticality or aggregate task completion as freely editable task fields. An operational status control must invoke the relevant permitted workflow action. Keep project task movement distinct from checklist workflow movement and board placement; they have different rules and revision preconditions.

## 4. Shared task form

### Entry points and modes

| Entry point           | Initial data                                                                         | Save behavior                                                  |
| --------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Create task           | Blank core fields; explicit defaults only.                                           | POST the canonical task submission.                            |
| Branch from checklist | Blank task fields plus the selected checklist UUID/revision and parent date context. | POST the same DTO with `branchFrom`.                           |
| Edit task             | Load the complete authorized task-form snapshot.                                     | PATCH the task with its current revision.                      |
| Edit branch           | Load the same snapshot, including its source checklist context.                      | PATCH using the same edit structure; the source cannot change. |

Use one form component and one section model with mode-specific adapters. Create and edit request types retain their different required fields; do not force them into an inaccurate universal wire type. There must be no separate branch field implementation.

### Sections

| Section        | Information it owns                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Task details   | Title, description and classifications: task type, priority, severity and labels.                                         |
| People         | App-wide assignee search using user UUIDs, pending task offers/recipient acknowledgement, and owning reportee membership. |
| Checklist work | This task’s own checklist definitions and their document deliverable definitions.                                         |
| Documents      | Supported starter document definitions, selected uploads and exact source attachment references.                          |
| Planning       | Duration, earliest start, manual date inputs and applicable justification.                                                |
| Dependencies   | Incoming task predecessors and dependencies between this task’s own checklist entries.                                    |

Structure context, rank and source relationships must use deliberate controls or mode context where relevant. They do not all need to appear as ordinary text inputs. Cross-task dependency actions, project calendar changes and document content/history keep their existing dedicated interfaces.

Start with essential details, then reveal optional sections through clear navigation or expansion. The implementation may use steps, tabs or sections, but all modes must use the same section components and validation behavior. Do not make optional sections mandatory merely because they exist in the DTO.

Allow users to review the intended changes before saving. Explain consequential removals and changes to ownership. A dirty form needs an unsaved-change prompt before navigation; silently discarding a branch form is especially confusing because the source checklist must remain unchanged until the save succeeds.

### Branch rules

- Show the source checklist and its owning task as context. Do not prefill the new task’s title, description, people, dates, classifications or other metadata from them.
- Show the permitted parent date window. Client validation can help, but backend working-calendar and scheduling validation remains authoritative.
- Keep the source link immutable. On editing, preserve the returned source identity/revision when included in the request.
- Keep child tasks out of the current form. Branching opens a new instance of the shared form for one new task.
- After successful branching, refresh both source and branch views. The source checklist becomes a branch marker; do not continue displaying executable controls for it.

## 5. Wire and save contract

The canonical project-relative endpoints are:

| Operation              | Endpoint                                                |
| ---------------------- | ------------------------------------------------------- |
| Create root or branch  | `POST /projects/{projectId}/task-submissions`           |
| Load editable metadata | `GET /projects/{projectId}/task-submissions/{taskId}`   |
| Save metadata edits    | `PATCH /projects/{projectId}/task-submissions/{taskId}` |

The existing JSON branch route is an alias using the same full creation DTO and standard submission response. Retire frontend code expecting its old narrow body or `childTaskId` response. Prefer the canonical endpoint for both contexts, including multipart uploads.

The form read returns `taskId`, `expectedRevision`, `task`, `checklists`, `starterDocuments`, `dependencies`, `taskDependencies` and optional `branchFrom`. It is an editable projection, distinct from task detail, board, tree and schedule responses. Remove readonly `taskId` and add an idempotency key when constructing a save body; allowlist fields rather than spreading arbitrary cached objects.

### Partial edits and collections

| User intent                           | Request representation                                                     |
| ------------------------------------- | -------------------------------------------------------------------------- |
| Leave a field or section unchanged    | Omit it.                                                                   |
| Change a scalar                       | Send the validated new value.                                              |
| Clear a nullable date/classification  | Send `null` only where the schema permits it.                              |
| Replace a collection                  | Send its desired contents, retaining the existing rows that should remain. |
| Clear a collection                    | Send `[]`, subject to workflow/history permissions.                        |
| Retain an existing checklist/document | Keep its UUID and expected revision.                                       |
| Add a new checklist                   | Use a stable request-local `localId` and its required fields.              |

Never initialize an unloaded section to `[]` and submit it. A failed or unauthorized read is not an empty collection. When sending a collection, include every retained row in that collection; omission of a row can mean removal. Omitted fields within retained rows remain unchanged.

The preferred edit adapter sends changed fields and changed collections. A full-form save is also supported when the complete snapshot was loaded and retained rows carry their revisions. Unchanged accepted checklist rows, branch markers and document definitions must remain intact. Actual changes to protected work require the appropriate separate business action, such as reopening; a form must not bypass that rule.

Local checklist dependency replacement affects links between the current task’s own checklist entries. Links connecting other tasks remain outside that replacement. Incoming task dependencies are distinct from outgoing task links. Do not flatten these into one interchangeable dependency collection.

### Save, retry and conflict behavior

Treat one metadata save as one business request. The backend coordinates its task/checklist/document changes, calculation results, history, retry result and delivery intent. The frontend must not follow it with duplicate assignment, checklist, document or dependency writes to “finish” the same setup.

Generate one idempotency key per intended save. Preserve the exact request and selected file bytes through a retry after an uncertain outcome. Resolve that outcome before submitting changed intent. After a stale revision conflict, retain the user’s draft, fetch current data and let the user reconcile; never silently adopt the latest revision and overwrite.

Use JSON when no new bytes are needed. For uploads, send one JSON `payload` field and file parts matched by `fileKey`; let the browser set the multipart boundary. Definitions, file versions and accepted evidence are different records. Selecting a newer file must not replace the identity of evidence already reviewed.

Creation/edit success returns `{ receipt: { taskId, runId }, current, replayed }`. `current` is the task-detail projection, not a replacement for the full form snapshot. Reload the form after a successful save if editing continues, especially to obtain document revisions. Do not invent new revisions locally. A replay can return the original receipt with freshly authorized current state.

## 6. Simplify the rest of the app

### App navigation

Within the selected workspace/project, organize the working experience around Tasks, Documents and Change requests. Keep board, task tree, dependencies and schedule as views of task work, with shared links back to task detail. User, membership and project configuration remain supporting settings with consistent access handling.

Documents should remain reachable through their task context and any browsing supported by the available APIs. This plan does not assume a project-wide document listing endpoint exists. Change requests retain their project list and task context. Navigation can make these areas feel like one application while respecting their separate records, permissions and lifecycles.

### Shared task detail

Task detail is the common destination from lists, board, task tree, schedule, document context and change-request context. Show the task’s identity, work, current permissions, related records and available actions consistently. Its Edit action opens the shared form. An assignee who can execute work may lack permission to open the manager-only form; do not hide their execution actions simply because Edit is unavailable.

### Documents

Reuse document rows, definition editing, version history and content access components across task detail and document views. Initial definitions and supported starter references belong in the task form; later uploads, references, downloads and history continue through their document operations. Keep exact version identities visible where review depends on them. Use authenticated content endpoints rather than constructing storage URLs.

### Change requests

Offer change requests as a separate, task-linked workflow during execution. Use the task-only, upward reportee routing and downward requester-confirmation workflow in [the change-request handoff](change-request-frontend-handoff.md), retaining discussion, attachments and decision history. Task creation may optionally link required or contextual work to an existing request. Do not add an initial change-request section to task creation, and do not interpret task Save as a change-request decision. Any stricter UI eligibility rule about when execution has “started” needs an explicit backend capability or agreed rule; do not infer it from elapsed calendar time.

### Board, trees, dependencies and schedule

These are different projections of shared records. Each uses its own response adapter and pagination/filter contract, while opening the same record detail and relevant explicit actions. Display backend progress and scheduling results; do not independently sum child progress, count a branch twice or run a competing client-side critical-path algorithm.

The existing backend supplies task tree/board views and separate document/change-request queries. A combined project tree containing all three areas is a proposed frontend navigation improvement, not an existing unified backend tree endpoint. Compose it only from available authorized, properly paginated data. If complete relationships cannot be obtained, identify the backend contract needed before presenting the tree as complete. A filtered or partially loaded tree must not imply that unseen work does not exist.

### Assignee discovery and acknowledgement

Search app-wide users through the existing authorized discovery API, not the project member directory. Send selected user UUIDs as `assigneeUserIds`; keep reportee membership UUIDs separate. Allow pending offers to enabled app users before membership. Explicit acceptance by the named recipient atomically joins the workspace/project with standard Member roles where needed; separate membership invitation acceptance is unnecessary. Active roles are preserved. Selecting a person, saving metadata or accepting project membership does not officially acknowledge responsibility. Show Pending acceptance and offer recipient-only Accept/Decline actions. Refetch capabilities after decisions; task managers can cancel/reinvite but cannot accept for someone else. [The assignment consent contract](task-assignment-consent.md) defines the APIs and states.

### Project context and permissions

Share project selection, app-wide discovery and project configuration option loading, authenticated requests, errors and capability presentation across the app. Preserve UUID distinctions between users and memberships. Use current backend capabilities to explain actions and handle subsequent rejection after access changes. Do not recreate authorization from role names or treat a broad administrator label as owning-reportee authority.

## 7. Frontend implementation structure

Keep the following responsibilities distinct without duplicating business models:

- Shared task form sections and a form draft for the current task only.
- Explicit adapters for blank creation, source-context creation, form hydration and partial edit serialization.
- Generated API request/response types and a shared authenticated client with serialized session refresh.
- Business action handlers for workflow, task structure, placement, document operations and change-request decisions.
- Query/cache adapters for task detail, editable form, lists, board/tree, documents, change requests and schedule results.

Form state must track which sections loaded, which changed and which removals were intentional. Selected files and temporary checklist IDs belong to the current form draft. Do not merge historical evidence into mutable form state. Shared components are the intended simplification; a single global object containing every screen, revision and lifecycle would obscure the ownership this plan establishes.

After a mutation, reconcile the affected detail/form and relevant project projections. Branching affects the source and the branch; schedule-affecting edits affect schedule/dependency views; workflow actions can affect ancestor progress. Invalidate or refetch authoritative projections rather than manually propagating guessed totals. On access loss, stop exposing the protected cached data and follow the existing session/access recovery behavior.

## 8. Delivery sequence

| Phase                                | Deliverable                                                                                          | Completion evidence                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1. Contract inventory                | Map current create, edit and branch forms, mutation chains, view adapters and legacy branch calls.   | Every existing entry point has an explicit destination in this plan; backend gaps are recorded.    |
| 2. Shared form                       | Implement shared sections and mode adapters; hydrate edits from the form endpoint.                   | Root and branch creation/editing work through the same components with one metadata save.          |
| 3. Safe reconciliation               | Implement omission semantics, deliberate replacement/removal, files, revision conflicts and retries. | Untouched data/history survives, failures retain drafts and uncertain saves do not duplicate work. |
| 4. Shared detail and actions         | Route view entry points to consistent detail and separate business actions.                          | The same task has consistent editing/action behavior from every supported view.                    |
| 5. Derived views and related records | Reconcile caches and reuse document/change-request components; assess combined tree feasibility.     | Views agree after saves/actions and proposed navigation never assumes unsupported API data.        |
| 6. Remove duplication                | Remove superseded forms, save chains, response assumptions and competing calculations.               | Frontend integration and regression tests pass; no old path remains necessary for supported flows. |

This is an implementation sequence, not authorization to deploy or to change backend business rules as part of frontend cleanup.

## 9. Acceptance contract

The frontend improvement is complete when all of the following are demonstrated through frontend tests and integration against the current backend:

1. Assignee candidates come from app-wide discovery; new task responsibility is pending until the named person accepts. Root creation, branch creation, root editing and branch editing use the same section components and metadata field model. Each save deals with one task only.
2. A simple task needs no optional metadata. Branch creation starts blank, retains its source checklist context and respects parent date bounds and required child checklist work.
3. Loading and saving an unchanged form preserves checklists, documents, dependencies, UUIDs, protected history and workflow state. Empty arrays appear only for intentional collection clearing/replacement.
4. Users can retain unchanged accepted work while editing permitted task metadata; attempts to change protected definitions receive a clear explanation and preserve the draft.
5. New checklist local IDs resolve correctly, retained rows keep UUIDs/revisions, and removals do not silently erase links owned by other tasks.
6. Initial document definitions/uploads/references use one save; later file versions and accepted evidence remain distinct and accessible through their proper operations.
7. No task form contains child-task arrays, change-request creation, approval decisions, editable aggregate progress or calculated critical-path results.
8. Status changes, review, reopening, task movement and board placement invoke the appropriate explicit actions with their own authority/revisions. An acceptance or change-request approval cannot be replaced by a generic metadata update.
9. Timeout/replay, stale revision, validation, size, permission and unavailable-content cases have tested recovery. The client does not issue duplicate follow-up writes after a successful metadata save.
10. Lists, task tree, board, schedule and related-record views reconcile after changes. They display backend results and use UUID-based navigation without assuming identical response shapes or complete unpaginated data.
11. Current permissions govern both form access and actions. An access-revoked session does not retain a usable protected editor, and a view-only user cannot save through a hidden control.
12. The legacy branch request/response assumptions are removed, generated types match current OpenAPI and every supported entry point works without the superseded forms.

Existing backend test evidence is recorded in [progress.md](progress.md). It proves the backend behaviors cited here; it is not evidence that this proposed frontend experience has been implemented or tested.

### Browser assignment verification follow-up (2026-11-11)

Verified in the accessible “Frontend 1.4 verification” project, using the signed-in account and a clearly marked QA task. Workspace discovery was enabled with explicit user approval. Self-search now returns the caller's matching profile even when their personal discovery setting is off; other users still cannot discover that profile. Keep app-wide search for other people and offer an “Assign to myself” shortcut without changing profile privacy.

Frontend acceptance criteria from the browser test:

- Rename “Assign members” to “Request assignees”; replace “Choose the project members” with “Choose people across the app.” Keep membership prerequisites separate from task consent.
- Show pending people as “Pending acceptance” in task headers and list cells, rather than as acknowledged assignees or anonymous “+1” avatars. Preserve the selected display name without relying on the public discovery directory to find opted-out users.
- Provide recipient-only Accept/Decline controls for pending requests, including self-requests. Use the project pending-request endpoint to render actionable requests independently of inbox delivery. In the tested browser, People showed Pending acceptance but no decision controls; Inbox was empty. Browser acceptance therefore remains blocked by frontend integration, although the compiled HTTP acceptance flow passes.
- Preserve drafts when workspace discovery becomes enabled; provide a clear retry and bounded loading/error state. Keep the privacy explanation concise and show membership guidance when relevant.
- Use edit-specific review text: “Check your changes before saving” and “Nothing is saved until you choose Save changes.” The shared edit wizard currently still refers to creating the task.
- Present an unavailable-project explanation instead of silently redirecting to Projects when a linked project cannot be opened.

Browser evidence: task `ed6f1afc-a8ae-46d2-ab70-b7abc001b71f` was created as “[QA] Assignment UX 2026-11-11”, then renamed with “— edited” through the shared wizard. Both saves retained Pending acceptance. No frontend files were edited because this repository's scope prohibits it. No other person's assignment or membership was changed.
