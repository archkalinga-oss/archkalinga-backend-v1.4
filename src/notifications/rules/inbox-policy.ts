/** Audit history is comprehensive; inbox delivery is an explicit product policy. */
export const taskActivityEvents = [
  'TASK_CREATED',
  'TASK_UPDATED',
  'TASK_DELETED',
  'TASK_MOVED',
  'TASK_CLASSIFIED',
] as const;

export const statusChangeEvents = [
  'CHECKLIST_MOVE',
  'CHECKLIST_SUBMIT',
  'CHECKLIST_ACCEPT',
  'CHECKLIST_REJECT',
  'CHECKLIST_WITHDRAW',
  'CHECKLIST_REOPENED',
] as const;

export function isStatusChangeEvent(eventType: string): boolean {
  return statusChangeEvents.some((type) => type === eventType);
}

const inboxEvents = new Set<string>([
  ...taskActivityEvents,
  'PROJECT_INVITED',
  'WORKSPACE_INVITED',
  'TASK_ASSIGNED',
  'TASK_ASSIGNMENT_REQUESTED',
  'TASK_REPORTEE_CHANGED',
  ...statusChangeEvents,
  'COMMENT_CREATED',
  'CHANGE_REQUEST_PROPOSE_RESOLUTION',
  'CHANGE_REQUEST_REQUIRE_WORK',
  'CHANGE_REQUEST_PASS_DOWN',
  'CHANGE_REQUEST_ACCEPT',
  'CHANGE_REQUEST_CLOSE',
  'CHANGE_REQUEST_TRANSFER',
  'CHANGE_REQUEST_TASK_LINKED',
  'CHANGE_REQUEST_CREATED',
  'CHANGE_REQUEST_REVIEW',
  'CHANGE_REQUEST_ASSIGN_REVIEWER',
  'CHANGE_REQUEST_SUBMIT_REVISION',
  'CHANGE_REQUEST_REOPEN',
  'CHANGE_REQUEST_ESCALATE',
  'CHANGE_REQUEST_RETURN',
  'CHANGE_REQUEST_RESOLVE',
  'CHANGE_REQUEST_MESSAGE_ADDED',
]);

export function isInboxEvent(event: {
  eventType: string;
  visibility: string;
}): boolean {
  return event.visibility !== 'SECURITY' && inboxEvents.has(event.eventType);
}

export function isTaskActivityEvent(eventType: string): boolean {
  return taskActivityEvents.some((type) => type === eventType);
}

/** Lifecycle changes require timely attention; thread chatter remains inbox-only. */
export const changeRequestEmailEvents = [
  'CHANGE_REQUEST_CREATED',
  'CHANGE_REQUEST_ESCALATE',
  'CHANGE_REQUEST_PROPOSE_RESOLUTION',
  'CHANGE_REQUEST_REQUIRE_WORK',
  'CHANGE_REQUEST_PASS_DOWN',
  'CHANGE_REQUEST_ACCEPT',
  'CHANGE_REQUEST_RETURN',
  'CHANGE_REQUEST_CLOSE',
  'CHANGE_REQUEST_REOPEN',
  'CHANGE_REQUEST_TRANSFER',
  'CHANGE_REQUEST_TASK_LINKED',
] as const;

export function requiresWorkflowEmail(eventType: string): boolean {
  return [
    'CHECKLIST_SUBMIT',
    'CHECKLIST_ACCEPT',
    'CHECKLIST_REJECT',
    ...changeRequestEmailEvents,
  ].some((type) => type === eventType);
}
