import { DomainError } from '../../../common/errors/domain-error.js';
import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';
import { validateTaskManualSchedule } from './validate-task-manual-schedule.js';

export function validateTaskInputAliases(
  input: ILegacyTaskCreationInput,
): void {
  if (
    input.assignedMembers !== undefined &&
    (input.assigneeMembershipIds !== undefined ||
      input.assigneeUserIds !== undefined)
  ) {
    throw new DomainError('AMBIGUOUS_ASSIGNEES', 400);
  }

  if (input.dependencies !== undefined && input.dependencyIds !== undefined) {
    throw new DomainError('AMBIGUOUS_DEPENDENCIES', 400);
  }

  validateTaskManualSchedule(input);
}
