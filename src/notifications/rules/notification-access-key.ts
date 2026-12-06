import type { DeliveryEvent } from '../interfaces/delivery-event.js';

/** Resource-sensitive decisions must never reuse an ordinary task/project decision. */
export function notificationAccessKey(event: DeliveryEvent): string | null {
  if (
    event.resource_type.endsWith('_INVITE') ||
    event.visibility === 'SECURITY' ||
    event.event_type === 'TASK_ASSIGNMENT_REQUESTED' ||
    event.event_type === 'TASK_DELETED' ||
    event.event_type.startsWith('CHANGE_REQUEST_') ||
    !event.project_id
  )
    return null;
  return JSON.stringify([event.project_id, event.task_id]);
}
