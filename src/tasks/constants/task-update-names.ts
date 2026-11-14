export const TASK_UPDATE_NAMES = {
  ASSIGN_TASK: { request: 'TASK_ASSIGN', event: 'TASK_ASSIGNED' },
  CHANGE_REPORTEE: { request: 'TASK_REPORTEE', event: 'TASK_REPORTEE_CHANGED' },
  UPDATE_TASK: { request: 'TASK_EDIT', event: 'TASK_UPDATED' },
  ADD_CHECKLIST_ITEM: { request: 'CHECKLIST_ADD', event: 'CHECKLIST_CREATED' },
} as const;
