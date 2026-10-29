import type { EntityManager } from 'typeorm';
import { queryRows } from '../database/query.js';
import { deliverInbox } from '../notifications/deliver-inbox.js';
import { canReadEvent } from '../notifications/queries/event-visibility.js';
import type { DeliveryEvent } from '../notifications/interfaces/delivery-event.js';
import { readEnvironment } from '../configuration/environment.js';
import { workflowEmailText } from './email-content.js';
import { sendSecurityEmail } from './security-email.js';
import type { PendingDelivery } from './interfaces/pending-delivery.js';
import type { EmailAdapter } from './email.js';
import type { Storage } from '../file-storage/storage.js';
import { DeliveryFailure } from './failure.js';

export async function deliverEvent(
  manager: EntityManager,
  event: PendingDelivery,
  email: EmailAdapter,
  storage: Pick<Storage, 'remove'>,
): Promise<void> {
  const payload = event.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new DeliveryFailure('INVALID_PAYLOAD', true);
  const data = payload as Record<string, unknown>;
  if (data.kind === 'EMAIL') {
    await sendSecurityEmail(manager, data, event.id, email);
    return;
  }
  if (data.kind === 'STORAGE_CLEANUP') {
    if (typeof data.storageKey !== 'string' || !data.storageKey)
      throw new DeliveryFailure('INVALID_PAYLOAD', true);
    await manager.query(
      'select pg_advisory_xact_lock(hashtextextended($1,0))',
      [`storage:${data.storageKey}`],
    );
    const rows = await queryRows(
      manager,
      `select id from task_document_attachments_uuid_rows where storage_key=$1 and tombstoned_at is null union all select id from change_request_message_attachments_uuid_rows where storage_key=$1 and tombstoned_at is null limit 1`,
      [data.storageKey],
    );
    if (!rows.length) await storage.remove(data.storageKey);
    return;
  }
  if (data.kind === 'WORKFLOW_EMAIL') {
    if (
      typeof data.userId !== 'string' ||
      typeof data.sourceEventId !== 'string'
    )
      throw new DeliveryFailure('INVALID_PAYLOAD', true);
    const source = (
      await queryRows<DeliveryEvent>(
        manager,
        'select * from audit_events_uuid_rows where id=$1',
        [data.sourceEventId],
      )
    )[0];
    if (!source || !(await canReadEvent(manager, source, data.userId))) return;
    const user = (
      await queryRows<{ email: string }>(
        manager,
        'select email from users_uuid_rows where id=$1 and disabled_at is null',
        [data.userId],
      )
    )[0];
    if (user)
      await email.send(
        {
          to: user.email,
          subject: 'Work review update',
          text: workflowEmailText(readEnvironment().webOrigin),
        },
        event.id,
      );
    return;
  }
  if (
    data.kind !== undefined ||
    ['SECURITY_EMAIL', 'STORAGE_CLEANUP', 'WORKFLOW_EMAIL'].includes(
      event.event_type,
    )
  )
    throw new DeliveryFailure('INVALID_PAYLOAD', true);
  await deliverInbox(manager, event.id);
}
