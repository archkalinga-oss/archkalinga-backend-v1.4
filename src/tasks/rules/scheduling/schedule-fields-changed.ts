import type { TaskScheduleDto } from '../../dtos/shared/task-schedule.dto.js';

export function scheduleFieldsChanged(
  row: {
    durationDays: string | null;
    earliestStartDate: string | null;
    manualStartDate: string | null;
    manualFinishDate: string | null;
  },
  taskScheduleDto: TaskScheduleDto,
): boolean {
  return (
    (taskScheduleDto.durationDays !== undefined &&
      taskScheduleDto.durationDays !== Number(row.durationDays)) ||
    (taskScheduleDto.earliestStartDate !== undefined &&
      taskScheduleDto.earliestStartDate !== row.earliestStartDate) ||
    (taskScheduleDto.manualStartDate !== undefined &&
      taskScheduleDto.manualStartDate !== row.manualStartDate) ||
    (taskScheduleDto.manualFinishDate !== undefined &&
      taskScheduleDto.manualFinishDate !== row.manualFinishDate)
  );
}
