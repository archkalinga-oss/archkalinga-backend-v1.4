import type { TaskUpdateCommand } from '../../interfaces/task-update.js';

export function taskUpdateMemberships(operation: TaskUpdateCommand): string[] {
  switch (operation.operationName) {
    case 'ASSIGN_TASK':
      return operation.input.assigneeMembershipIds ?? [];
    case 'CHANGE_REPORTEE':
      return [operation.input.membershipId];
    default:
      return [];
  }
}
