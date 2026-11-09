import { scheduleFieldsChanged } from './schedule-fields-changed.js';
import type { EditTaskChecklistDto } from '../dtos/updates/edit-task-submission.dto.js';
import type { Checklist } from '../entities/checklist.entity.js';

/** Unchanged rows in a complete form do not rewrite reviewed or branched work. */
export function checklistDefinitionChanged(
  row: Checklist,
  input: EditTaskChecklistDto,
  rank: number,
): boolean {
  return (
    rank !== row.rank ||
    (input.title !== undefined && input.title !== row.title) ||
    (input.description !== undefined &&
      input.description !== row.description) ||
    scheduleFieldsChanged(row, input)
  );
}
