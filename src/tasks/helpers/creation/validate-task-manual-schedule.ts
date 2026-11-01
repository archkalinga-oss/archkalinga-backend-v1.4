import { DomainError } from '../../../common/errors/domain-error.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';

export function validateTaskManualSchedule(input: TaskRecordInput): void {
  const manual = Boolean(input.plannedStartDate || input.plannedEndDate);

  if (
    (manual && input.isManuallyScheduled !== true) ||
    (input.isManuallyScheduled && !manual) ||
    (manual && !input.manualScheduleReason) ||
    (!manual && input.manualScheduleReason)
  ) {
    throw new DomainError('INVALID_MANUAL_SCHEDULE', 400);
  }

  if (
    input.plannedStartDate &&
    input.plannedEndDate &&
    input.plannedEndDate < input.plannedStartDate
  ) {
    throw new DomainError('INVALID_MANUAL_SCHEDULE', 400);
  }
}
