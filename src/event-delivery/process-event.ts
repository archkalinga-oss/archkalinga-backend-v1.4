import type { Database } from '../database/database.js';
import { queryRows } from '../database/query.js';
import type { PendingDelivery } from './interfaces/pending-delivery.js';
import { deliverEvent } from './deliver-event.js';
import type { EmailAdapter } from './email.js';
import type { Storage } from '../file-storage/storage.js';
import { DeliveryFailure } from './failure.js';

export async function processDeliveryEvent(
  database: Pick<Database, 'transaction'>,
  eventId: string,
  email: EmailAdapter,
  storage: Pick<Storage, 'remove'>,
): Promise<void> {
  await database.transaction(async (manager) => {
    const event = (
      await queryRows<PendingDelivery>(
        manager,
        'select * from event_deliveries_uuid_rows where id=$1 for update',
        [eventId],
      )
    )[0];
    if (!event || ['DELIVERED', 'PARKED'].includes(event.status)) return;
    if (event.attempts >= 8) {
      await manager.query(
        "update event_deliveries set status='PARKED',locked_until=null where id=$1",
        [eventId],
      );
      return;
    }
    await manager.query(
      'update event_deliveries set attempts=attempts+1 where id=$1',
      [eventId],
    );
    await manager.query('savepoint delivery_attempt');
    try {
      await deliverEvent(manager, event, email, storage);
      await manager.query(
        "update event_deliveries set status='DELIVERED',delivered_at=now(),locked_until=null,last_error=null where id=$1",
        [eventId],
      );
      await manager.query('release savepoint delivery_attempt');
    } catch (error) {
      await manager.query('rollback to savepoint delivery_attempt');
      const failure =
        error instanceof DeliveryFailure
          ? error
          : new DeliveryFailure('DELIVERY_FAILED', false);
      await manager.query(
        `update event_deliveries set status=$2,last_error=$3,locked_until=null,available_at=$4 where id=$1`,
        [
          eventId,
          failure.permanent || event.attempts + 1 >= 8 ? 'PARKED' : 'FAILED',
          failure.code,
          new Date(
            Date.now() + Math.min(3600000, 1000 * 2 ** (event.attempts + 1)),
          ),
        ],
      );
    }
  });
}
