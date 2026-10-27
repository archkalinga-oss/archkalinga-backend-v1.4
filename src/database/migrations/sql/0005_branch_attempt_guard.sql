-- Branch source loses execution state only after its pending review is resolved.
CREATE OR REPLACE FUNCTION validate_checklist_workflow() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE item_uuid uuid; item task_checklist_items%ROWTYPE; mapped_stage text; canonical_status boolean;
BEGIN
  IF TG_TABLE_NAME = 'task_checklist_items' THEN item_uuid := NEW.id;
  ELSE item_uuid := NEW.checklist_item_id; END IF;
  SELECT * INTO item FROM task_checklist_items WHERE id = item_uuid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF item.linked_child_task_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM checklist_submissions WHERE checklist_item_id = item.id AND outcome = 'PENDING') THEN
      RAISE EXCEPTION 'branched source cannot retain a pending attempt' USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
  END IF;
  SELECT stage, canonical INTO mapped_stage, canonical_status FROM project_statuses WHERE id = item.status_id;
  IF (canonical_status AND mapped_stage IS DISTINCT FROM item.effective_stage)
    OR (NOT canonical_status AND item.effective_stage NOT IN ('TODO','IN_PROGRESS')) THEN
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
