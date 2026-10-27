# ArchKalinga 1.4 source-model audit

Source inspected: current 1.3 migrations 0001–0009, typed schema exports, requirements ownership sections, schema/workflow/naming-migration and progress-policy tests. This is source inspection, not a runtime verification claim.

## Count and ownership

The initial migration declares **41 application tables**. Migrations 0002–0009 add columns, extend checks, replace triggers or rename existing objects; none creates another table. Drizzle migration metadata (`drizzle.migrations`) is outside that inventory. TypeORM migration metadata must likewise be treated separately. All many-to-many associations already have explicit row identities; no TypeORM `ManyToMany`/`JoinTable` is needed or permitted.

No import-specific or reporting-specific table exists. Excluding those features does not justify deleting calendar, immutable calculation run/result, audit, retries, delivery or notification tables. All 41 inherited tables support selected product functionality or its foundations.

One task owns a checklist collection; there is no checklist header table. `checklist_entries` contains independently executable entries or retained sources linked to child tasks. A submission is one review attempt, evidence freezes exact definition/file identities, review notes are append-only note revisions. Document definitions and uploaded file versions have different lifecycles.

## Mapping conventions

Entities are one per table in feature `entities/` folders. Registry: `src/database/entities.ts`, exported `applicationEntities`. Public feature barrels export named classes. Every scalar foreign key remains an explicit camelCase `...Id` property; each inherited FK also has a named loaded relation using `Relation<T>`. Relations use string targets and type-only imports to avoid runtime ESM cycles. All relations disable eager loading and cascading and retain `ON DELETE RESTRICT`. Nullable FK relations are nullable. Join entities remain ordinary entities with their inherited UUID IDs. No implicit join table exists.

PostgreSQL `numeric` and `bigint` map to strings to preserve exact precision; date-only fields map to ISO date strings, timestamptz to Date, JSON to the recursive JsonValue type. Service boundaries must deliberately convert scheduling numbers and attachment byte lengths with bounds checks. SQL migrations own database defaults, checks, uniqueness, indexes, trigger functions and deferrability; entities are not an alternate schema authority. Always configure `synchronize:false` and use the TypeORM transaction manager throughout operations.

Nine TypeORM migration wrappers preserve exact source SQL assets in `src/database/migrations/sql/`. `applicationMigrations` exports their ordered registry. Build must copy SQL assets to the same relative directory alongside compiled wrappers. Migration downs refuse destructive rollback. These migrations create a separate fresh 1.4 schema; they must never be run against an existing 1.3 database. An existing-data migration would require an explicitly reviewed mapping/adoption process rather than replaying CREATE TABLE.

## Integrity that must survive the ORM conversion

- Composite FKs enforce project/workspace ownership, including task-parent, task-classification, role-membership, dependency endpoints, task/checklist ownership, exact document version evidence, current document definition and current schedule-run identity. IDs alone are insufficient.
- All FKs restrict deletion. Historical attribution must not be cascade-deleted.
- `users_email_normalized_unique` enforces case-insensitive identity; token hashes, membership pairs, per-scope names, task-assignee/label pairs, dependency edges, attempt numbers, document revision/file numbers, request review-round reviewer and notification recipient/event/kind retain uniqueness.
- Partial unique indexes enforce four canonical stage identities, one pending submission, exact/nonfile evidence deduplication, one run/typed-target result and retry uniqueness per PROJECT/TASK/CHECKLIST scope.
- `reject_history_change` protects document revisions, submission evidence, review notes, schedule runs/results, audits and saved request results. Submission history permits one PENDING-to-decision update and forbids deletion; later reopening never edits accepted attempts. Attachment identity permits only the first tombstone mutation.
- Canonical statuses cannot be deleted, deactivated or remapped. A deferred project trigger requires all four canonical statuses at transaction commit.
- `validate_checklist_entry_state` and its deferred entry/submission constraint triggers maintain effective-stage/status agreement, pending-attempt review equivalence, an accepted attempt for Done, and no pending attempt on a branched source. Custom active columns may retain TODO/IN_PROGRESS effective stage independent of their display mapping. Latest body is from migration 0009, incorporating 0004/0005 rules.
- Evidence inserts must reference a deliverable owned by that pending submission's entry. A deferred definition trigger plus deferred composite FK requires a document's current revision to exist in its own definition history.
- Current schedule-run pointer must select a successful run in the same project and exact schedule-input revision. Result typed target requires exactly one of task/checklist entry.
- Task rich description permits a JSON string or a `doc` object with content array, and the current GIN search expression handles both.
- Retry scope CHECKs prevent mis-targeted saved outcomes. Lookup must recheck current authorization before replay; database uniqueness complements explicit locking and request hashes.
- Delivery status includes PENDING, PROCESSING, PUBLISHED, FAILED, DELIVERED and PARKED; delivered_at measures completion age, separate from published_at.

## Scope-specific preservation tests to port

`test/schema.integration.spec.ts` checks 41-table inventory; cross-project role/status/parent rejection; four canonical stages; pending-attempt uniqueness; accepted history; fake Done rejection; retry typed scope/concurrent uniqueness; atomic task/audit/result/delivery rollback.

`test/naming-migration.integration.spec.ts` checks populated upgrade identity preservation, immutable accepted evidence/results/calculations, deferred workflow/evidence guards and concurrent retry deduplication. Its historical Drizzle ledger checks need adaptation for a fresh TypeORM database, while SQL/domain assertions remain relevant.

`src/tasks/rules/checklist-transitions.spec.ts` establishes fileless submit from Todo, legitimate dual-role self-approval, explicit Review resolution, custom-status rejection behavior, current reportee-only reopen, membership revocation and non-executable branch sources. `progress-rollup.spec.ts` establishes equal immediate-unit weighting, branch counting once, root-only averaging, hidden work inclusion, reopening ancestor decrease, no intermediate rounding, deep nesting and malformed hierarchy detection.

No test was executed by this audit. Runtime concurrency, migration installation and ORM metadata checks must be run on an isolated disposable database before completion is claimed.

## Table-by-table current column and relationship inventory

SQL below normalizes migration 0009 names and the later added columns/check values. It is a documentation inventory; original SQL assets remain unchanged. Column defaults are database-owned. Each FK list is exhaustive and all delete actions restrict. Composite target references are kept intact.

### 1. `users` → `User`

One person’s account, profile, password/security state and account-level settings.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  email_verified_at timestamptz,
  disabled_at timestamptz,
  discovery_enabled boolean NOT NULL DEFAULT false,
  bio text,
  profession text,
  specialty text,
  token_generation integer NOT NULL DEFAULT 0,
  verification_token_hash text,
  verification_expires_at timestamptz,
  reset_token_hash text,
  reset_expires_at timestamptz,
  failed_login_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
  two_factor_enabled boolean NOT NULL DEFAULT false
```

No foreign keys.

### 2. `user_sessions` → `UserSession`

One signed-in session with expiring, rotating refresh credentials and revocation state.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  refresh_token_hash text NOT NULL,
  previous_refresh_token_hash text,
  token_generation integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  rotated_at timestamptz,
  reauthenticated_at timestamptz,
  device_name text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (refresh_token_hash)
```

Foreign keys:

- `(user_id)` → `users (id)`.

### 3. `workspaces` → `Workspace`

One workspace that groups members and projects.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by_user_id uuid NOT NULL,
  discovery_enabled boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
```

Foreign keys:

- `(created_by_user_id)` → `users (id)`.

### 4. `workspace_roles` → `WorkspaceRole`

One named workspace role and its permission set.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  protected boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, name)
```

Foreign keys:

- `(workspace_id)` → `workspaces (id)`.

### 5. `workspace_members` → `WorkspaceMember`

One person’s workspace membership, role and active state.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
```

Foreign keys:

- `(workspace_id)` → `workspaces (id)`.
- `(user_id)` → `users (id)`.
- `(workspace_id, role_id)` → `workspace_roles (workspace_id, id)`.

### 6. `workspace_invites` → `WorkspaceInvite`

One invitation to join a workspace, including intended role, expiry and decision.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  email text NOT NULL,
  token_hash text NOT NULL,
  role_id uuid NOT NULL,
  invited_by_user_id uuid NOT NULL,
  intended_user_id uuid,
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED','REVOKED','EXPIRED')),
  decided_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (token_hash)
```

Foreign keys:

- `(workspace_id)` → `workspaces (id)`.
- `(invited_by_user_id)` → `users (id)`.
- `(intended_user_id)` → `users (id)`.
- `(workspace_id, role_id)` → `workspace_roles (workspace_id, id)`.

### 7. `projects` → `Project`

One project, its planning constraints and pointer to the current successful schedule run.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_by_user_id uuid NOT NULL,
  archived_at timestamptz,
  planned_start_date date,
  required_finish_date date,
  schedule_input_revision integer NOT NULL DEFAULT 0,
  current_schedule_run_id uuid,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
```

Foreign keys:

- `(workspace_id)` → `workspaces (id)`.
- `(created_by_user_id)` → `users (id)`.
- `(id, current_schedule_run_id)` → `task_schedule_calculation_runs (project_id, id)`.

### 8. `project_roles` → `ProjectRole`

One named project role and its permission set.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  protected boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name)
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 9. `project_memberships` → `ProjectMembership`

One person’s project membership, role and active state.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(user_id)` → `users (id)`.
- `(project_id, role_id)` → `project_roles (project_id, id)`.

### 10. `project_invites` → `ProjectInvite`

One invitation to join a project, including intended role, expiry and decision.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  email text NOT NULL,
  token_hash text NOT NULL,
  role_id uuid NOT NULL,
  invited_by_user_id uuid NOT NULL,
  intended_user_id uuid,
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED','REVOKED','EXPIRED')),
  decided_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (token_hash)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(invited_by_user_id)` → `users (id)`.
- `(intended_user_id)` → `users (id)`.
- `(project_id, role_id)` → `project_roles (project_id, id)`.

### 11. `project_statuses` → `ProjectStatus`

One project’s canonical stage or custom active board column, including its name and order.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  stage text NOT NULL CHECK (stage IN ('TODO','IN_PROGRESS','IN_REVIEW','DONE')),
  canonical boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  color text,
  rank integer NOT NULL DEFAULT 0,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name),
  CHECK ((canonical AND active) OR (NOT canonical AND stage IN ('TODO','IN_PROGRESS')))
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 12. `project_task_types` → `ProjectTaskType`

One project’s selectable task type.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  color text,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name)
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 13. `project_priorities` → `ProjectPriority`

One project’s selectable priority.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  color text,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name)
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 14. `project_severities` → `ProjectSeverity`

One project’s selectable severity.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  color text,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name)
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 15. `project_labels` → `ProjectLabel`

One project’s selectable label.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  color text,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, name)
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 16. `tasks` → `Task`

One task with its parent relationship, current reportee, description, classifications and scheduling inputs. Status and percentage are calculated, not stored here.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  parent_task_id uuid,
  reportee_user_id uuid NOT NULL,
  created_by_user_id uuid NOT NULL,
  title text NOT NULL,
  description jsonb NOT NULL DEFAULT '\"\"'::jsonb,
  rank integer NOT NULL DEFAULT 0,
  task_type_id uuid,
  priority_id uuid,
  severity_id uuid,
  deleted_at timestamptz,
  duration_days numeric(12,4) CHECK (duration_days > 0),
  earliest_start_date date,
  manual_start_date date,
  manual_finish_date date,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, id, parent_task_id),
  CHECK (parent_task_id IS DISTINCT FROM id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(reportee_user_id)` → `users (id)`.
- `(created_by_user_id)` → `users (id)`.
- `(project_id, parent_task_id)` → `tasks (project_id, id)`.
- `(project_id, reportee_user_id)` → `project_memberships (project_id, user_id)`.
- `(project_id, task_type_id)` → `project_task_types (project_id, id)`.
- `(project_id, priority_id)` → `project_priorities (project_id, id)`.
- `(project_id, severity_id)` → `project_severities (project_id, id)`.

### 17. `task_assignees` → `TaskAssignee`

One person assigned to one task.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, user_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(user_id)` → `users (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, user_id)` → `project_memberships (project_id, user_id)`.

### 18. `task_labels` → `TaskLabel`

One label applied to one task.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  label_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, label_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, label_id)` → `project_labels (project_id, id)`.

### 19. `checklist_entries` → `ChecklistEntry`

One ordered entry in a task’s checklist, with execution/review state or a link to the child task created by branching it.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL DEFAULT 0,
  status_id uuid,
  effective_stage text CHECK (effective_stage IN ('TODO','IN_PROGRESS','IN_REVIEW','DONE')),
  linked_child_task_id uuid,
  deleted_at timestamptz,
  duration_days numeric(12,4) CHECK (duration_days > 0),
  earliest_start_date date,
  manual_start_date date,
  manual_finish_date date,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, task_id, id),
  UNIQUE (linked_child_task_id),
  CHECK ((linked_child_task_id IS NULL AND status_id IS NOT NULL AND effective_stage IS NOT NULL) OR (linked_child_task_id IS NOT NULL AND status_id IS NULL AND effective_stage IS NULL AND duration_days IS NULL AND earliest_start_date IS NULL AND manual_start_date IS NULL AND manual_finish_date IS NULL))
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, status_id)` → `project_statuses (project_id, id)`.
- `(project_id, linked_child_task_id, task_id)` → `tasks (project_id, id, parent_task_id)`.

### 20. `task_dependencies` → `TaskDependency`

One predecessor/successor scheduling relationship between two tasks, including dependency type and lag.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  predecessor_id uuid NOT NULL,
  successor_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('FS','SS','FF','SF')),
  lag_days numeric(12,4) NOT NULL DEFAULT 0,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, predecessor_id, successor_id, type),
  CHECK (predecessor_id <> successor_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, predecessor_id)` → `tasks (project_id, id)`.
- `(project_id, successor_id)` → `tasks (project_id, id)`.

### 21. `checklist_dependencies` → `ChecklistDependency`

One predecessor/successor scheduling relationship between two checklist entries.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  predecessor_id uuid NOT NULL,
  successor_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('FS','SS','FF','SF')),
  lag_days numeric(12,4) NOT NULL DEFAULT 0,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, predecessor_id, successor_id, type),
  CHECK (predecessor_id <> successor_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, predecessor_id)` → `checklist_entries (project_id, id)`.
- `(project_id, successor_id)` → `checklist_entries (project_id, id)`.

### 22. `task_comments` → `TaskComment`

One task discussion comment or reply, with author, current body and deletion marker.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  author_user_id uuid NOT NULL,
  parent_comment_id uuid,
  body text NOT NULL,
  deleted_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, task_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(author_user_id)` → `users (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, task_id, parent_comment_id)` → `task_comments (project_id, task_id, id)`.

### 23. `task_documents` → `TaskDocument`

One named task document/requirement with its kind, optional owning checklist entry and current definition revision. The row is not an uploaded file version.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  checklist_entry_id uuid,
  kind text NOT NULL CHECK (kind IN ('STARTER','REFERENCE','DELIVERABLE')),
  created_by_user_id uuid NOT NULL,
  current_revision_id uuid,
  source_document_id uuid,
  deleted_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (project_id, task_id, id),
  CHECK ((kind = 'DELIVERABLE' AND checklist_entry_id IS NOT NULL) OR (kind <> 'DELIVERABLE' AND checklist_entry_id IS NULL))
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(created_by_user_id)` → `users (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, task_id, checklist_entry_id)` → `checklist_entries (project_id, task_id, id)`.
- `(project_id, source_document_id)` → `task_documents (project_id, id)`.
- `(project_id, id, current_revision_id)` → `task_document_revisions (project_id, document_id, id)` (DEFERRABLE INITIALLY DEFERRED).

### 24. `task_document_revisions` → `TaskDocumentRevision`

One immutable revision of a document’s name, description and metadata.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  document_id uuid NOT NULL,
  revision_number integer NOT NULL CHECK (revision_number > 0),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  author_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, revision_number),
  UNIQUE (project_id, document_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(author_user_id)` → `users (id)`.
- `(project_id, document_id)` → `task_documents (project_id, id)`.

### 25. `task_document_attachments` → `TaskDocumentAttachment`

One immutable uploaded/reference file version for a document, with storage identity, hash and optional tombstone.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  document_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  storage_key text NOT NULL,
  file_name text NOT NULL,
  content_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  sha256 text NOT NULL,
  uploaded_by_user_id uuid NOT NULL,
  source_attachment_id uuid,
  tombstoned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number),
  UNIQUE (project_id, document_id, id),
  UNIQUE (project_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(uploaded_by_user_id)` → `users (id)`.
- `(project_id, document_id)` → `task_documents (project_id, id)`.
- `(project_id, source_attachment_id)` → `task_document_attachments (project_id, id)`.

### 26. `checklist_submissions` → `ChecklistSubmission`

One numbered review attempt for a checklist entry; a pending attempt can receive exactly one decision.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  checklist_entry_id uuid NOT NULL,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  submitted_by_user_id uuid NOT NULL,
  note text,
  outcome text NOT NULL DEFAULT 'PENDING' CHECK (outcome IN ('PENDING','ACCEPTED','REJECTED','WITHDRAWN')),
  decided_by_user_id uuid,
  decided_at timestamptz,
  decision_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (checklist_entry_id, attempt_number),
  CHECK ((outcome = 'PENDING' AND decided_at IS NULL AND decided_by_user_id IS NULL) OR (outcome <> 'PENDING' AND decided_at IS NOT NULL AND decided_by_user_id IS NOT NULL))
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(submitted_by_user_id)` → `users (id)`.
- `(decided_by_user_id)` → `users (id)`.
- `(project_id, checklist_entry_id)` → `checklist_entries (project_id, id)`.

### 27. `checklist_submission_evidence` → `ChecklistSubmissionEvidence`

One frozen document-definition/file-version reference submitted as evidence for one review attempt.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  document_id uuid NOT NULL,
  attachment_id uuid,
  definition_revision_id uuid NOT NULL,
  display_name text NOT NULL,
  file_name text,
  created_at timestamptz NOT NULL DEFAULT now()
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, submission_id)` → `checklist_submissions (project_id, id)`.
- `(project_id, document_id, attachment_id)` → `task_document_attachments (project_id, document_id, id)`.
- `(project_id, document_id, definition_revision_id)` → `task_document_revisions (project_id, document_id, id)`.

### 28. `checklist_review_notes` → `ChecklistReviewNote`

One immutable revision of a reviewer note on one submission. `note_id` groups revisions of the same note.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  note_id uuid NOT NULL,
  revision_number integer NOT NULL CHECK (revision_number > 0),
  author_user_id uuid NOT NULL,
  body text NOT NULL,
  deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (note_id, revision_number)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(author_user_id)` → `users (id)`.
- `(project_id, submission_id)` → `checklist_submissions (project_id, id)`.

### 29. `change_requests` → `ChangeRequest`

One proposed change against a task/optional checklist entry, with current lifecycle and resolution state.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  checklist_entry_id uuid,
  created_by_user_id uuid NOT NULL,
  title text NOT NULL,
  reason text NOT NULL,
  impact_type text NOT NULL,
  priority text NOT NULL DEFAULT 'NORMAL',
  cost_impact numeric(18,2),
  time_impact_days numeric(12,4),
  proposed_changes text NOT NULL,
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','UNDER_REVIEW','ESCALATED','APPROVED','REJECTED','RETURNED_FOR_REVISION','CANCELLED')),
  review_round integer NOT NULL DEFAULT 1 CHECK (review_round > 0),
  escalated_to_user_id uuid,
  resolution text,
  resolved_by_user_id uuid,
  resolved_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(created_by_user_id)` → `users (id)`.
- `(escalated_to_user_id)` → `users (id)`.
- `(resolved_by_user_id)` → `users (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, task_id, checklist_entry_id)` → `checklist_entries (project_id, task_id, id)`.

### 30. `change_request_documents` → `ChangeRequestDocument`

One document associated with a change request.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  change_request_id uuid NOT NULL,
  document_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (change_request_id, document_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, change_request_id)` → `change_requests (project_id, id)`.
- `(project_id, document_id)` → `task_documents (project_id, id)`.

### 31. `change_request_thread_messages` → `ChangeRequestThreadMessage`

One conversation message in a change request.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  change_request_id uuid NOT NULL,
  author_user_id uuid NOT NULL,
  body text,
  deleted_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(author_user_id)` → `users (id)`.
- `(project_id, change_request_id)` → `change_requests (project_id, id)`.

### 32. `change_request_message_attachments` → `ChangeRequestMessageAttachment`

One immutable file attached to a change-request message, with optional tombstone.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  message_id uuid NOT NULL,
  storage_key text NOT NULL,
  file_name text NOT NULL,
  content_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  sha256 text NOT NULL,
  uploaded_by_user_id uuid NOT NULL,
  tombstoned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(uploaded_by_user_id)` → `users (id)`.
- `(project_id, message_id)` → `change_request_thread_messages (project_id, id)`.

### 33. `change_request_reviews` → `ChangeRequestReview`

One reviewer assignment/decision for one change request and review round.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  change_request_id uuid NOT NULL,
  reviewer_user_id uuid NOT NULL,
  review_round integer NOT NULL CHECK (review_round > 0),
  decision text CHECK (decision IN ('APPROVED','REJECTED','RETURNED_FOR_REVISION')),
  reason text,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (change_request_id, review_round, reviewer_user_id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(reviewer_user_id)` → `users (id)`.
- `(project_id, change_request_id)` → `change_requests (project_id, id)`.

### 34. `project_calendars` → `ProjectCalendar`

One project’s working week, timezone and normal working-day hours.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  work_week integer[] NOT NULL DEFAULT ARRAY[1,2,3,4,5],
  hours_per_day numeric(6,2) NOT NULL DEFAULT 8 CHECK (hours_per_day > 0 AND hours_per_day <= 24),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id),
  UNIQUE (project_id, id),
  CHECK (cardinality(work_week) > 0 AND work_week <@ ARRAY[0,1,2,3,4,5,6])
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 35. `project_calendar_exceptions` → `ProjectCalendarException`

One date-specific exception to a project calendar.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  calendar_id uuid NOT NULL,
  date date NOT NULL,
  working boolean NOT NULL,
  hours numeric(6,2) CHECK (hours > 0 AND hours <= 24),
  reason text,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (calendar_id, date)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, calendar_id)` → `project_calendars (project_id, id)`.

### 36. `task_schedule_calculation_runs` → `TaskScheduleCalculationRun`

One immutable calculation attempt, including exact input snapshot, algorithm version, status and summary/errors.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  input_revision integer NOT NULL,
  actor_user_id uuid NOT NULL,
  trigger text NOT NULL,
  algorithm_version text NOT NULL,
  status text NOT NULL CHECK (status IN ('SUCCEEDED','FAILED')),
  input_snapshot jsonb NOT NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(actor_user_id)` → `users (id)`.

### 37. `schedule_results` → `ScheduleResult`

One task’s or checklist entry’s calculated dates, float and explanation within one immutable schedule run.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  run_id uuid NOT NULL,
  task_id uuid,
  checklist_entry_id uuid,
  early_start_date date NOT NULL,
  early_finish_date date NOT NULL,
  late_start_date date NOT NULL,
  late_finish_date date NOT NULL,
  early_start_offset numeric(12,4) NOT NULL,
  early_finish_offset numeric(12,4) NOT NULL,
  late_start_offset numeric(12,4) NOT NULL,
  late_finish_offset numeric(12,4) NOT NULL,
  total_float numeric(12,4) NOT NULL,
  free_float numeric(12,4) NOT NULL,
  critical boolean NOT NULL,
  explanation jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(task_id, checklist_entry_id) = 1)
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(project_id, run_id)` → `task_schedule_calculation_runs (project_id, id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, checklist_entry_id)` → `checklist_entries (project_id, id)`.

### 38. `saved_request_results` → `SavedRequestResult`

One committed operation result for a project/task/checklist-entry retry key; retries compare the original input hash and reuse this result.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  operation_name text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('PROJECT','TASK','CHECKLIST')),
  task_id uuid,
  checklist_entry_id uuid,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((scope = 'PROJECT' AND task_id IS NULL AND checklist_entry_id IS NULL) OR (scope = 'TASK' AND task_id IS NOT NULL AND checklist_entry_id IS NULL) OR (scope = 'CHECKLIST' AND task_id IS NULL AND checklist_entry_id IS NOT NULL))
```

Foreign keys:

- `(project_id)` → `projects (id)`.
- `(actor_user_id)` → `users (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.
- `(project_id, checklist_entry_id)` → `checklist_entries (project_id, id)`.

### 39. `audit_events` → `AuditEvent`

One immutable attributed business/security event, including before/after data and visibility scope.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  project_id uuid,
  actor_user_id uuid,
  actor_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  event_type text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  visibility text NOT NULL CHECK (visibility IN ('SECURITY','WORKSPACE','PROJECT','TASK')),
  task_id uuid,
  before jsonb,
  after jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (project_id IS NULL OR workspace_id IS NOT NULL)
```

Foreign keys:

- `(workspace_id)` → `workspaces (id)`.
- `(actor_user_id)` → `users (id)`.
- `(workspace_id, project_id)` → `projects (workspace_id, id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.

### 40. `event_deliveries` → `EventDelivery`

One committed event’s durable delivery state, including retry attempts, publication, delivery or parking; payload identity stays unchanged.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  project_id uuid,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','PUBLISHED','FAILED','DELIVERED','PARKED')),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  published_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
  delivered_at timestamptz
```

Foreign keys:

- `(project_id)` → `projects (id)`.

### 41. `notifications` → `Notification`

One person’s inbox notification for a source event, with read/dismiss state.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source_event_id uuid NOT NULL,
  kind text NOT NULL,
  project_id uuid,
  task_id uuid,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  read_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, source_event_id, kind)
```

Foreign keys:

- `(user_id)` → `users (id)`.
- `(project_id)` → `projects (id)`.
- `(project_id, task_id)` → `tasks (project_id, id)`.

## Supporting indexes

The named indexes below supplement primary and in-table unique constraints. The source migrations remain authoritative for exact current names and SQL.

```sql
CREATE UNIQUE INDEX users_email_normalized_unique ON users (lower(email));
CREATE INDEX sessions_user_idx ON user_sessions(user_id);
CREATE INDEX workspace_members_user_idx ON workspace_members(user_id, workspace_id);
CREATE INDEX project_memberships_user_idx ON project_memberships(user_id, project_id);
CREATE INDEX tasks_parent_rank_idx ON tasks(project_id, parent_task_id, rank);
CREATE INDEX checklist_entries_task_status_rank_idx ON checklist_entries(task_id, status_id, rank);
CREATE UNIQUE INDEX statuses_one_canonical_stage ON project_statuses(project_id, stage) WHERE canonical;
CREATE UNIQUE INDEX submissions_one_pending ON checklist_submissions(checklist_entry_id) WHERE outcome = 'PENDING';
CREATE UNIQUE INDEX evidence_attachment_unique ON checklist_submission_evidence(submission_id, attachment_id) WHERE attachment_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_fileless_unique ON checklist_submission_evidence(submission_id, document_id, definition_revision_id) WHERE attachment_id IS NULL;
CREATE INDEX task_dependencies_successor_idx ON task_dependencies(project_id, successor_id);
CREATE INDEX checklist_dependencies_successor_idx ON checklist_dependencies(project_id, successor_id);
CREATE INDEX documents_owner_idx ON task_documents(project_id, task_id, checklist_entry_id);
CREATE INDEX attachments_storage_idx ON task_document_attachments(storage_key) WHERE tombstoned_at IS NULL;
CREATE INDEX message_attachments_storage_idx ON change_request_message_attachments(storage_key) WHERE tombstoned_at IS NULL;
CREATE INDEX change_requests_task_status_idx ON change_requests(task_id, status);
CREATE INDEX request_messages_timeline_idx ON change_request_thread_messages(change_request_id, created_at);
CREATE UNIQUE INDEX schedule_results_task_unique ON schedule_results(run_id, task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX schedule_results_checklist_entry_unique ON schedule_results(run_id, checklist_entry_id) WHERE checklist_entry_id IS NOT NULL;
CREATE UNIQUE INDEX saved_request_results_project_unique ON saved_request_results(project_id, actor_user_id, operation_name, idempotency_key) WHERE scope = 'PROJECT';
CREATE UNIQUE INDEX saved_request_results_task_unique ON saved_request_results(project_id, actor_user_id, operation_name, task_id, idempotency_key) WHERE scope = 'TASK';
CREATE UNIQUE INDEX saved_request_results_checklist_entry_unique ON saved_request_results(project_id, actor_user_id, operation_name, checklist_entry_id, idempotency_key) WHERE scope = 'CHECKLIST';
CREATE INDEX audit_scope_time_idx ON audit_events(project_id, created_at);
CREATE INDEX audit_workspace_time_idx ON audit_events(workspace_id, created_at);
CREATE INDEX audit_override_idx ON audit_events(project_id, event_type, created_at);
CREATE INDEX notifications_inbox_idx ON notifications(user_id, read_at, created_at);
CREATE INDEX event_deliveries_status_available_idx ON event_deliveries(status, available_at);
CREATE INDEX tasks_search_idx ON tasks USING gin(to_tsvector('simple', title || ' ' ||
  CASE WHEN jsonb_typeof(description) = 'string' THEN description #>> '{}'
  ELSE jsonb_path_query_array(description, '$.**.text')::text END));
```
