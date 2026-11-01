import type { Database } from '../../database/database.js';
import { queryRows } from '../../database/query.js';

export async function enqueueDueBackgroundJobs(
  database: Pick<Database, 'transaction'>,
  queue: { enqueue: (eventId: string) => Promise<void> },
): Promise<number> {
  const claimed = await database.transaction(async (manager) => {
    const rows = await queryRows<{ id: string }>(
      manager,
      `select id from event_deliveries_uuid_rows where status not in ('DELIVERED','PARKED') and available_at<=now() and (locked_until is null or locked_until<now()) order by created_at limit 50 for update skip locked`,
    );
    for (const row of rows)
      await manager.query(
        "update event_deliveries set status='PROCESSING',locked_until=now()+interval '60 seconds' where id=$1",
        [row.id],
      );
    return rows;
  });
  for (const row of claimed) {
    try {
      await queue.enqueue(row.id);
      await database.transaction((manager) =>
        manager.query(
          "update event_deliveries set status='PUBLISHED',published_at=now(),locked_until=null,available_at=now()+interval '5 minutes',last_error=null where id=$1 and status='PROCESSING'",
          [row.id],
        ),
      );
    } catch {
      await database.transaction((manager) =>
        manager.query(
          "update event_deliveries set status='FAILED',locked_until=null,available_at=now()+interval '30 seconds',last_error='QUEUE_UNAVAILABLE' where id=$1 and status='PROCESSING'",
          [row.id],
        ),
      );
    }
  }
  return claimed.length;
}
