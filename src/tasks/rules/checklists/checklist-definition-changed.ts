import type { EditTaskChecklistDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import type { Checklist } from '../../entities/checklist.entity.js';
import { scheduleFieldsChanged } from '../scheduling/schedule-fields-changed.js';

/** Unchanged rows in a complete form do not rewrite reviewed or branched work. */
export function checklistDefinitionChanged(
  row: Checklist,
  editTaskChecklistDto: EditTaskChecklistDto,
  rank: number,
): boolean {
  return (
    rank !== row.rank ||
    (editTaskChecklistDto.title !== undefined &&
      editTaskChecklistDto.title !== row.title) ||
    (editTaskChecklistDto.description !== undefined &&
      editTaskChecklistDto.description !== row.description) ||
    scheduleFieldsChanged(row, editTaskChecklistDto)
  );
}
