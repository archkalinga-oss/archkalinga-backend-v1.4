-- Fresh v1.3 schema. All foreign keys restrict deletion to preserve attribution and history.
CREATE TABLE users (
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
);

CREATE TABLE user_sessions (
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
);

CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by_user_id uuid NOT NULL,
  discovery_enabled boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspace_roles (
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
);

CREATE TABLE workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE TABLE workspace_invites (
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
);

CREATE TABLE projects (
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
);

CREATE TABLE project_roles (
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
);

CREATE TABLE project_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

CREATE TABLE project_invites (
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
);

CREATE TABLE project_statuses (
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
  CHECK ((canonical AND active) OR (NOT canonical AND stage = 'IN_PROGRESS'))
);

CREATE TABLE project_task_types (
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
);

CREATE TABLE project_priorities (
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
);

CREATE TABLE project_severities (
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
);

CREATE TABLE project_labels (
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
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  parent_task_id uuid,
  reportee_user_id uuid NOT NULL,
  created_by_user_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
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
);

CREATE TABLE task_assignees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, user_id)
);

CREATE TABLE task_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  label_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, label_id)
);

CREATE TABLE task_checklist_items (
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
);

CREATE TABLE task_dependencies (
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
);

CREATE TABLE checklist_dependencies (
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
);

CREATE TABLE task_comments (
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
);

CREATE TABLE task_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  checklist_item_id uuid,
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
  CHECK ((kind = 'DELIVERABLE' AND checklist_item_id IS NOT NULL) OR (kind <> 'DELIVERABLE' AND checklist_item_id IS NULL))
);

CREATE TABLE task_document_revisions (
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
);

CREATE TABLE task_document_attachments (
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
);

CREATE TABLE checklist_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  checklist_item_id uuid NOT NULL,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  submitted_by_user_id uuid NOT NULL,
  note text,
  outcome text NOT NULL DEFAULT 'PENDING' CHECK (outcome IN ('PENDING','ACCEPTED','REJECTED','WITHDRAWN')),
  decided_by_user_id uuid,
  decided_at timestamptz,
  decision_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, id),
  UNIQUE (checklist_item_id, attempt_number),
  CHECK ((outcome = 'PENDING' AND decided_at IS NULL AND decided_by_user_id IS NULL) OR (outcome <> 'PENDING' AND decided_at IS NOT NULL AND decided_by_user_id IS NOT NULL))
);

CREATE TABLE checklist_submission_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  document_id uuid NOT NULL,
  attachment_id uuid,
  definition_revision_id uuid NOT NULL,
  display_name text NOT NULL,
  file_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE checklist_review_notes (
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
);

CREATE TABLE change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  checklist_item_id uuid,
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
);

CREATE TABLE change_request_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  change_request_id uuid NOT NULL,
  document_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (change_request_id, document_id)
);

CREATE TABLE change_request_thread_messages (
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
);

CREATE TABLE change_request_message_attachments (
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
);

CREATE TABLE change_request_reviews (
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
);

CREATE TABLE project_calendars (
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
);

CREATE TABLE project_calendar_exceptions (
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
);

CREATE TABLE task_schedule_calculation_runs (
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
);

CREATE TABLE task_schedule_explanations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  run_id uuid NOT NULL,
  task_id uuid,
  checklist_item_id uuid,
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
  CHECK (num_nonnulls(task_id, checklist_item_id) = 1)
);

CREATE TABLE command_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  command_kind text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('PROJECT','TASK','CHECKLIST')),
  task_id uuid,
  checklist_item_id uuid,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((scope = 'PROJECT' AND task_id IS NULL AND checklist_item_id IS NULL) OR (scope = 'TASK' AND task_id IS NOT NULL AND checklist_item_id IS NULL) OR (scope = 'CHECKLIST' AND task_id IS NULL AND checklist_item_id IS NOT NULL))
);

CREATE TABLE audit_events (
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
);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  project_id uuid,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','PUBLISHED','FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  published_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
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
);

ALTER TABLE user_sessions ADD FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE workspaces ADD FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE workspace_roles ADD FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE RESTRICT;
ALTER TABLE workspace_members ADD FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE RESTRICT;
ALTER TABLE workspace_members ADD FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE workspace_members ADD FOREIGN KEY (workspace_id, role_id) REFERENCES workspace_roles (workspace_id, id) ON DELETE RESTRICT;
ALTER TABLE workspace_invites ADD FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE RESTRICT;
ALTER TABLE workspace_invites ADD FOREIGN KEY (invited_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE workspace_invites ADD FOREIGN KEY (intended_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE workspace_invites ADD FOREIGN KEY (workspace_id, role_id) REFERENCES workspace_roles (workspace_id, id) ON DELETE RESTRICT;
ALTER TABLE projects ADD FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE RESTRICT;
ALTER TABLE projects ADD FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE project_roles ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_memberships ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_memberships ADD FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE project_memberships ADD FOREIGN KEY (project_id, role_id) REFERENCES project_roles (project_id, id) ON DELETE RESTRICT;
ALTER TABLE project_invites ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_invites ADD FOREIGN KEY (invited_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE project_invites ADD FOREIGN KEY (intended_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE project_invites ADD FOREIGN KEY (project_id, role_id) REFERENCES project_roles (project_id, id) ON DELETE RESTRICT;
ALTER TABLE project_statuses ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_task_types ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_priorities ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_severities ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_labels ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (reportee_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id, parent_task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id, reportee_user_id) REFERENCES project_memberships (project_id, user_id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id, task_type_id) REFERENCES project_task_types (project_id, id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id, priority_id) REFERENCES project_priorities (project_id, id) ON DELETE RESTRICT;
ALTER TABLE tasks ADD FOREIGN KEY (project_id, severity_id) REFERENCES project_severities (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_assignees ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_assignees ADD FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_assignees ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_assignees ADD FOREIGN KEY (project_id, user_id) REFERENCES project_memberships (project_id, user_id) ON DELETE RESTRICT;
ALTER TABLE task_labels ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_labels ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_labels ADD FOREIGN KEY (project_id, label_id) REFERENCES project_labels (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_checklist_items ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_checklist_items ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_checklist_items ADD FOREIGN KEY (project_id, status_id) REFERENCES project_statuses (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_checklist_items ADD FOREIGN KEY (project_id, linked_child_task_id, task_id) REFERENCES tasks (project_id, id, parent_task_id) ON DELETE RESTRICT;
ALTER TABLE task_dependencies ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_dependencies ADD FOREIGN KEY (project_id, predecessor_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_dependencies ADD FOREIGN KEY (project_id, successor_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_dependencies ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE checklist_dependencies ADD FOREIGN KEY (project_id, predecessor_id) REFERENCES task_checklist_items (project_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_dependencies ADD FOREIGN KEY (project_id, successor_id) REFERENCES task_checklist_items (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_comments ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_comments ADD FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_comments ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_comments ADD FOREIGN KEY (project_id, task_id, parent_comment_id) REFERENCES task_comments (project_id, task_id, id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (project_id, task_id, checklist_item_id) REFERENCES task_checklist_items (project_id, task_id, id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (project_id, source_document_id) REFERENCES task_documents (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_document_revisions ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_document_revisions ADD FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_document_revisions ADD FOREIGN KEY (project_id, document_id) REFERENCES task_documents (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_document_attachments ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_document_attachments ADD FOREIGN KEY (uploaded_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_document_attachments ADD FOREIGN KEY (project_id, document_id) REFERENCES task_documents (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_document_attachments ADD FOREIGN KEY (project_id, source_attachment_id) REFERENCES task_document_attachments (project_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_submissions ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE checklist_submissions ADD FOREIGN KEY (submitted_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE checklist_submissions ADD FOREIGN KEY (decided_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE checklist_submissions ADD FOREIGN KEY (project_id, checklist_item_id) REFERENCES task_checklist_items (project_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_submission_evidence ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE checklist_submission_evidence ADD FOREIGN KEY (project_id, submission_id) REFERENCES checklist_submissions (project_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_submission_evidence ADD FOREIGN KEY (project_id, document_id, attachment_id) REFERENCES task_document_attachments (project_id, document_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_submission_evidence ADD FOREIGN KEY (project_id, document_id, definition_revision_id) REFERENCES task_document_revisions (project_id, document_id, id) ON DELETE RESTRICT;
ALTER TABLE checklist_review_notes ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE checklist_review_notes ADD FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE checklist_review_notes ADD FOREIGN KEY (project_id, submission_id) REFERENCES checklist_submissions (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (escalated_to_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_requests ADD FOREIGN KEY (project_id, task_id, checklist_item_id) REFERENCES task_checklist_items (project_id, task_id, id) ON DELETE RESTRICT;
ALTER TABLE change_request_documents ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE change_request_documents ADD FOREIGN KEY (project_id, change_request_id) REFERENCES change_requests (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_request_documents ADD FOREIGN KEY (project_id, document_id) REFERENCES task_documents (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_request_thread_messages ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE change_request_thread_messages ADD FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_request_thread_messages ADD FOREIGN KEY (project_id, change_request_id) REFERENCES change_requests (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_request_message_attachments ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE change_request_message_attachments ADD FOREIGN KEY (uploaded_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_request_message_attachments ADD FOREIGN KEY (project_id, message_id) REFERENCES change_request_thread_messages (project_id, id) ON DELETE RESTRICT;
ALTER TABLE change_request_reviews ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE change_request_reviews ADD FOREIGN KEY (reviewer_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE change_request_reviews ADD FOREIGN KEY (project_id, change_request_id) REFERENCES change_requests (project_id, id) ON DELETE RESTRICT;
ALTER TABLE project_calendars ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_calendar_exceptions ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE project_calendar_exceptions ADD FOREIGN KEY (project_id, calendar_id) REFERENCES project_calendars (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_calculation_runs ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_calculation_runs ADD FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_explanations ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_explanations ADD FOREIGN KEY (project_id, run_id) REFERENCES task_schedule_calculation_runs (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_explanations ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_schedule_explanations ADD FOREIGN KEY (project_id, checklist_item_id) REFERENCES task_checklist_items (project_id, id) ON DELETE RESTRICT;
ALTER TABLE command_receipts ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE command_receipts ADD FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE command_receipts ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE command_receipts ADD FOREIGN KEY (project_id, checklist_item_id) REFERENCES task_checklist_items (project_id, id) ON DELETE RESTRICT;
ALTER TABLE audit_events ADD FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON DELETE RESTRICT;
ALTER TABLE audit_events ADD FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE audit_events ADD FOREIGN KEY (workspace_id, project_id) REFERENCES projects (workspace_id, id) ON DELETE RESTRICT;
ALTER TABLE audit_events ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE outbox_events ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE notifications ADD FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT;
ALTER TABLE notifications ADD FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE RESTRICT;
ALTER TABLE notifications ADD FOREIGN KEY (project_id, task_id) REFERENCES tasks (project_id, id) ON DELETE RESTRICT;
ALTER TABLE projects ADD FOREIGN KEY (id, current_schedule_run_id) REFERENCES task_schedule_calculation_runs(project_id, id) ON DELETE RESTRICT;
ALTER TABLE task_documents ADD FOREIGN KEY (project_id, id, current_revision_id) REFERENCES task_document_revisions(project_id, document_id, id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED;

-- Bounded access paths and concurrency constraints.
CREATE UNIQUE INDEX users_email_normalized_unique ON users (lower(email));
CREATE INDEX sessions_user_idx ON user_sessions(user_id);
CREATE INDEX workspace_members_user_idx ON workspace_members(user_id, workspace_id);
CREATE INDEX project_memberships_user_idx ON project_memberships(user_id, project_id);
CREATE INDEX tasks_parent_rank_idx ON tasks(project_id, parent_task_id, rank);
CREATE INDEX checklist_owner_status_rank_idx ON task_checklist_items(task_id, status_id, rank);
CREATE UNIQUE INDEX statuses_one_canonical_stage ON project_statuses(project_id, stage) WHERE canonical;
CREATE UNIQUE INDEX submissions_one_pending ON checklist_submissions(checklist_item_id) WHERE outcome = 'PENDING';
CREATE UNIQUE INDEX evidence_attachment_unique ON checklist_submission_evidence(submission_id, attachment_id) WHERE attachment_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_fileless_unique ON checklist_submission_evidence(submission_id, document_id, definition_revision_id) WHERE attachment_id IS NULL;
CREATE INDEX task_dependencies_successor_idx ON task_dependencies(project_id, successor_id);
CREATE INDEX checklist_dependencies_successor_idx ON checklist_dependencies(project_id, successor_id);
CREATE INDEX documents_owner_idx ON task_documents(project_id, task_id, checklist_item_id);
CREATE INDEX attachments_storage_idx ON task_document_attachments(storage_key) WHERE tombstoned_at IS NULL;
CREATE INDEX message_attachments_storage_idx ON change_request_message_attachments(storage_key) WHERE tombstoned_at IS NULL;
CREATE INDEX change_requests_task_status_idx ON change_requests(task_id, status);
CREATE INDEX request_messages_timeline_idx ON change_request_thread_messages(change_request_id, created_at);
CREATE UNIQUE INDEX schedule_output_task_unique ON task_schedule_explanations(run_id, task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX schedule_output_checklist_unique ON task_schedule_explanations(run_id, checklist_item_id) WHERE checklist_item_id IS NOT NULL;
CREATE UNIQUE INDEX receipts_project_unique ON command_receipts(project_id, actor_user_id, command_kind, idempotency_key) WHERE scope = 'PROJECT';
CREATE UNIQUE INDEX receipts_task_unique ON command_receipts(project_id, actor_user_id, command_kind, task_id, idempotency_key) WHERE scope = 'TASK';
CREATE UNIQUE INDEX receipts_checklist_unique ON command_receipts(project_id, actor_user_id, command_kind, checklist_item_id, idempotency_key) WHERE scope = 'CHECKLIST';
CREATE INDEX audit_scope_time_idx ON audit_events(project_id, created_at);
CREATE INDEX audit_workspace_time_idx ON audit_events(workspace_id, created_at);
CREATE INDEX audit_override_idx ON audit_events(project_id, event_type, created_at);
CREATE INDEX notifications_inbox_idx ON notifications(user_id, read_at, created_at);
CREATE INDEX outbox_delivery_idx ON outbox_events(status, available_at);
CREATE INDEX tasks_search_idx ON tasks USING gin(to_tsvector('simple', title || ' ' || description));

-- Histories cannot be rewritten, including by a future generic mutation endpoint.
CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'immutable history: %', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;
CREATE TRIGGER immutable_document_revisions BEFORE UPDATE OR DELETE ON task_document_revisions FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_evidence BEFORE UPDATE OR DELETE ON checklist_submission_evidence FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_review_notes BEFORE UPDATE OR DELETE ON checklist_review_notes FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_runs BEFORE UPDATE OR DELETE ON task_schedule_calculation_runs FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_outputs BEFORE UPDATE OR DELETE ON task_schedule_explanations FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_receipts BEFORE UPDATE OR DELETE ON command_receipts FOR EACH ROW EXECUTE FUNCTION reject_history_change();

CREATE FUNCTION protect_submission_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'submission history cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF OLD.outcome <> 'PENDING' OR NEW.outcome = 'PENDING'
    OR (to_jsonb(NEW) - ARRAY['outcome','decided_by_user_id','decided_at','decision_reason'])
       IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['outcome','decided_by_user_id','decided_at','decision_reason']) THEN
    RAISE EXCEPTION 'submission may resolve exactly once' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_submission_history BEFORE UPDATE OR DELETE ON checklist_submissions FOR EACH ROW EXECUTE FUNCTION protect_submission_history();

CREATE FUNCTION protect_attachment_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'attachment identity cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - 'tombstoned_at') IS DISTINCT FROM (to_jsonb(OLD) - 'tombstoned_at')
    OR OLD.tombstoned_at IS NOT NULL THEN
    RAISE EXCEPTION 'only first attachment tombstone is mutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_document_attachment BEFORE UPDATE OR DELETE ON task_document_attachments FOR EACH ROW EXECUTE FUNCTION protect_attachment_identity();
CREATE TRIGGER protect_message_attachment BEFORE UPDATE OR DELETE ON change_request_message_attachments FOR EACH ROW EXECUTE FUNCTION protect_attachment_identity();

CREATE FUNCTION protect_canonical_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.canonical AND (TG_OP = 'DELETE' OR NOT NEW.canonical OR NOT NEW.active OR NEW.stage <> OLD.stage OR NEW.project_id <> OLD.project_id) THEN
    RAISE EXCEPTION 'canonical status cannot be deleted or remapped' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER canonical_status_protection BEFORE UPDATE OR DELETE ON project_statuses FOR EACH ROW EXECUTE FUNCTION protect_canonical_status();

CREATE FUNCTION require_project_canonical_statuses() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE project_uuid uuid;
BEGIN
  IF TG_TABLE_NAME = 'projects' THEN project_uuid := NEW.id;
  ELSE project_uuid := NEW.project_id; END IF;
  IF (SELECT count(*) FROM project_statuses WHERE project_id = project_uuid AND canonical AND active) <> 4 THEN
    RAISE EXCEPTION 'project requires four canonical stages' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER project_canonical_statuses AFTER INSERT ON projects DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION require_project_canonical_statuses();

CREATE FUNCTION validate_current_schedule_run() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.current_schedule_run_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM task_schedule_calculation_runs r WHERE r.id = NEW.current_schedule_run_id
      AND r.project_id = NEW.id AND r.status = 'SUCCEEDED' AND r.input_revision = NEW.schedule_input_revision
  ) THEN
    RAISE EXCEPTION 'current schedule must match successful current input revision' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER project_current_run_valid BEFORE INSERT OR UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION validate_current_schedule_run();

-- Deferred checks allow state/attempt updates in either order inside the same transaction.
CREATE FUNCTION validate_checklist_workflow() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE item_uuid uuid; item task_checklist_items%ROWTYPE; mapped_stage text;
BEGIN
  IF TG_TABLE_NAME = 'task_checklist_items' THEN item_uuid := NEW.id;
  ELSE item_uuid := NEW.checklist_item_id; END IF;
  SELECT * INTO item FROM task_checklist_items WHERE id = item_uuid;
  IF NOT FOUND OR item.linked_child_task_id IS NOT NULL THEN RETURN NULL; END IF;
  SELECT stage INTO mapped_stage FROM project_statuses WHERE id = item.status_id;
  IF mapped_stage IS DISTINCT FROM item.effective_stage THEN
    RAISE EXCEPTION 'effective stage must agree with status definition' USING ERRCODE = '23514';
  END IF;
  IF (item.effective_stage = 'IN_REVIEW') IS DISTINCT FROM EXISTS (
    SELECT 1 FROM checklist_submissions WHERE checklist_item_id = item.id AND outcome = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'review stage requires exactly one pending attempt' USING ERRCODE = '23514';
  END IF;
  IF item.effective_stage = 'DONE' AND NOT EXISTS (
    SELECT 1 FROM checklist_submissions WHERE checklist_item_id = item.id AND outcome = 'ACCEPTED'
  ) THEN
    RAISE EXCEPTION 'done stage requires accepted attempt' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER checklist_workflow_valid AFTER INSERT OR UPDATE ON task_checklist_items DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validate_checklist_workflow();
CREATE CONSTRAINT TRIGGER submission_workflow_valid AFTER INSERT OR UPDATE ON checklist_submissions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validate_checklist_workflow();

CREATE FUNCTION validate_submission_evidence_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM checklist_submissions s JOIN task_documents d ON d.checklist_item_id = s.checklist_item_id
    WHERE s.id = NEW.submission_id AND s.project_id = NEW.project_id AND s.outcome = 'PENDING'
      AND d.id = NEW.document_id AND d.project_id = NEW.project_id AND d.kind = 'DELIVERABLE'
  ) THEN
    RAISE EXCEPTION 'evidence must belong to pending submission item deliverable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER evidence_owner_valid BEFORE INSERT ON checklist_submission_evidence FOR EACH ROW EXECUTE FUNCTION validate_submission_evidence_owner();

CREATE FUNCTION require_document_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM task_documents WHERE id = NEW.id AND current_revision_id IS NULL) THEN
    RAISE EXCEPTION 'document requires a current definition revision' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER document_definition_required AFTER INSERT OR UPDATE ON task_documents DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION require_document_revision();
