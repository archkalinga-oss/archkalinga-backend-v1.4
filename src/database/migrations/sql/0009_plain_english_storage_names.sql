-- Ordinary-English storage names. Apply with the normal ordered migration runner.
-- ALTER ... RENAME preserves row values, table identity, foreign keys and indexes.
-- Existing result JSON, event payloads, scope values and operation values are unchanged.
ALTER TABLE task_checklist_items RENAME TO checklist_entries;
ALTER TABLE command_receipts RENAME TO saved_request_results;
ALTER TABLE outbox_events RENAME TO event_deliveries;
ALTER TABLE task_schedule_explanations RENAME TO schedule_results;

ALTER TABLE saved_request_results RENAME COLUMN command_kind TO operation_name;
ALTER TABLE saved_request_results RENAME COLUMN checklist_item_id TO checklist_entry_id;
ALTER TABLE task_documents RENAME COLUMN checklist_item_id TO checklist_entry_id;
ALTER TABLE checklist_submissions RENAME COLUMN checklist_item_id TO checklist_entry_id;
ALTER TABLE change_requests RENAME COLUMN checklist_item_id TO checklist_entry_id;
ALTER TABLE schedule_results RENAME COLUMN checklist_item_id TO checklist_entry_id;

-- PostgreSQL retargets dependencies by object identity. Give retained constraint
-- names the same vocabulary, including automatically named foreign/unique keys.
-- Renaming a primary/unique constraint also renames its backing index.
DO $$
DECLARE constraint_row record; new_name text;
BEGIN
  FOR constraint_row IN
    SELECT c.conname, c.conrelid::regclass AS table_name
    FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = current_schema()
      AND (c.conname LIKE '%task_checklist_items%'
        OR c.conname LIKE '%checklist_item%'
        OR c.conname LIKE '%command_receipts%'
        OR c.conname LIKE '%command_kind%'
        OR c.conname LIKE '%outbox_events%'
        OR c.conname LIKE '%task_schedule_explanations%')
  LOOP
    new_name := replace(replace(replace(replace(replace(replace(
      constraint_row.conname,
      'task_checklist_items', 'checklist_entries'),
      'checklist_item', 'checklist_entry'),
      'command_receipts', 'saved_request_results'),
      'command_kind', 'operation_name'),
      'outbox_events', 'event_deliveries'),
      'task_schedule_explanations', 'schedule_results');
    EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I',
      constraint_row.table_name, constraint_row.conname, new_name);
  END LOOP;
END $$;

ALTER INDEX checklist_owner_status_rank_idx RENAME TO checklist_entries_task_status_rank_idx;
ALTER INDEX receipts_project_unique RENAME TO saved_request_results_project_unique;
ALTER INDEX receipts_task_unique RENAME TO saved_request_results_task_unique;
ALTER INDEX receipts_checklist_unique RENAME TO saved_request_results_checklist_entry_unique;
ALTER INDEX outbox_delivery_idx RENAME TO event_deliveries_status_available_idx;
ALTER INDEX schedule_output_task_unique RENAME TO schedule_results_task_unique;
ALTER INDEX schedule_output_checklist_unique RENAME TO schedule_results_checklist_entry_unique;
ALTER TRIGGER immutable_receipts ON saved_request_results RENAME TO immutable_saved_request_results;
ALTER TRIGGER immutable_outputs ON schedule_results RENAME TO immutable_schedule_results;

-- PL/pgSQL source text is not rewritten by table/column renames. Replace the
-- affected bodies with the existing rules using the renamed identifiers.
CREATE OR REPLACE FUNCTION validate_checklist_workflow() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE entry_uuid uuid; entry checklist_entries%ROWTYPE; mapped_stage text; canonical_status boolean;
BEGIN
  IF TG_TABLE_NAME = 'checklist_entries' THEN entry_uuid := NEW.id;
  ELSE entry_uuid := NEW.checklist_entry_id; END IF;
  SELECT * INTO entry FROM checklist_entries WHERE id = entry_uuid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF entry.linked_child_task_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM checklist_submissions WHERE checklist_entry_id = entry.id AND outcome = 'PENDING') THEN
      RAISE EXCEPTION 'branched source cannot retain a pending attempt' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
  END IF;
  SELECT stage, canonical INTO mapped_stage, canonical_status FROM project_statuses WHERE id = entry.status_id;
  IF (canonical_status AND mapped_stage IS DISTINCT FROM entry.effective_stage)
    OR (NOT canonical_status AND entry.effective_stage NOT IN ('TODO','IN_PROGRESS')) THEN
    RAISE EXCEPTION 'effective stage must agree with status definition' USING ERRCODE = '23514';
  END IF;
  IF (entry.effective_stage = 'IN_REVIEW') IS DISTINCT FROM EXISTS (
    SELECT 1 FROM checklist_submissions WHERE checklist_entry_id = entry.id AND outcome = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'review stage requires exactly one pending attempt' USING ERRCODE = '23514';
  END IF;
  IF entry.effective_stage = 'DONE' AND NOT EXISTS (
    SELECT 1 FROM checklist_submissions WHERE checklist_entry_id = entry.id AND outcome = 'ACCEPTED'
  ) THEN
    RAISE EXCEPTION 'done stage requires accepted attempt' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION validate_submission_evidence_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM checklist_submissions s JOIN task_documents d ON d.checklist_entry_id = s.checklist_entry_id
    WHERE s.id = NEW.submission_id AND s.project_id = NEW.project_id AND s.outcome = 'PENDING'
      AND d.id = NEW.document_id AND d.project_id = NEW.project_id AND d.kind = 'DELIVERABLE'
  ) THEN
    RAISE EXCEPTION 'evidence must belong to pending submission item deliverable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

ALTER FUNCTION validate_checklist_workflow() RENAME TO validate_checklist_entry_state;
ALTER TRIGGER checklist_workflow_valid ON checklist_entries RENAME TO checklist_entry_state_valid;
ALTER TRIGGER submission_workflow_valid ON checklist_submissions RENAME TO submission_checklist_state_valid;

COMMENT ON TABLE checklist_entries IS
  'One executable entry in a task checklist, or a source entry linked to a child task; the task owns the checklist collection.';
COMMENT ON TABLE saved_request_results IS
  'One committed request result used to replay a retry without repeating its effects.';
COMMENT ON COLUMN saved_request_results.operation_name IS
  'Existing operation identifier used with actor, scope and retry key to find the original result.';
COMMENT ON TABLE event_deliveries IS
  'Durable delivery state for a committed event, including pending, delivered and parked attempts.';
COMMENT ON TABLE schedule_results IS
  'Calculated dates, float and explanation for one task or checklist entry in an immutable schedule run.';
