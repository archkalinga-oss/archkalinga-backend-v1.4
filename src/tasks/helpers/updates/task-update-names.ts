import type { TaskUpdate } from '../../services/updates/task-updates.js';

const names = {
  ASSIGN_TASK: { request: 'TASK_ASSIGN', event: 'TASK_ASSIGNED' },
  CHANGE_REPORTEE: { request: 'TASK_REPORTEE', event: 'TASK_REPORTEE_CHANGED' },
  UPDATE_TASK: { request: 'TASK_EDIT', event: 'TASK_UPDATED' },
  ADD_CHECKLIST_ITEM: { request: 'CHECKLIST_ADD', event: 'CHECKLIST_CREATED' },
} as const;

export function taskUpdateNames(operation: TaskUpdate['operationName']) {
  return names[operation];
}
