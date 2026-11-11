import type { TaskUpdate } from '../../services/updates/task-updates.js';

export function taskUpdateMemberships(operation: TaskUpdate): string[] {
  switch (operation.operationName) {
    case 'ASSIGN_TASK':
      return operation.input.assigneeMembershipIds ?? [];
    case 'CHANGE_REPORTEE':
      return [operation.input.membershipId];
    default:
      return [];
  }
}
