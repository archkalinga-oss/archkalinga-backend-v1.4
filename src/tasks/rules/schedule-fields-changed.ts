import type { TaskScheduleDto } from '../dtos/shared/task-schedule.dto.js';

export function scheduleFieldsChanged(
  row: {
    durationDays: string | null;
    earliestStartDate: string | null;
    manualStartDate: string | null;
    manualFinishDate: string | null;
  },
  input: TaskScheduleDto,
): boolean {
  return (
    (input.durationDays !== undefined &&
      input.durationDays !== Number(row.durationDays)) ||
    (input.earliestStartDate !== undefined &&
      input.earliestStartDate !== row.earliestStartDate) ||
    (input.manualStartDate !== undefined &&
      input.manualStartDate !== row.manualStartDate) ||
    (input.manualFinishDate !== undefined &&
      input.manualFinishDate !== row.manualFinishDate)
  );
}
