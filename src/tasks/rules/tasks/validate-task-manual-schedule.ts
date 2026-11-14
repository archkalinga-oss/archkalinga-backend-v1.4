import { DomainError } from '../../../common/errors/domain-error.js';
import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';

export function validateTaskManualSchedule(
  input: ILegacyTaskCreationInput,
): void {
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
