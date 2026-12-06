import type { EntityManager } from 'typeorm';
import type { DeliveryEvent } from '../interfaces/delivery-event.js';
import { canReadEvent } from './event-visibility.js';
import { notificationAccessKey } from '../rules/notification-access-key.js';

/** Only for one read transaction after lockNotificationActor; never shared or reused for writes. */
export function readNotificationVisibility(
  manager: EntityManager,
  userId: string,
) {
  if (!manager.queryRunner?.isTransactionActive)
    throw new Error('NOTIFICATION_READ_TRANSACTION_REQUIRED');
  const decisions = new Map<string, boolean>();
  return async (event: DeliveryEvent): Promise<boolean> => {
    const key = notificationAccessKey(event);
    if (key === null) return canReadEvent(manager, event, userId);
    const previous = decisions.get(key);
    if (previous !== undefined) return previous;
    const allowed = await canReadEvent(manager, event, userId);
    decisions.set(key, allowed);
    return allowed;
  };
}
