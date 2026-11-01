import type { Database } from '../../database/database.js';
import { queryRows } from '../../database/query.js';
import type { PendingBackgroundJob } from './interfaces/pending-background-job.js';
import { executeBackgroundJob } from './execute-background-job.js';
import type { EmailAdapter } from './email.js';
import type { Storage } from '../storage/storage.js';
import { BackgroundJobFailure } from './background-job-failure.js';

export async function processBackgroundJob(
  database: Pick<Database, 'transaction'>,
  eventId: string,
  email: EmailAdapter,
  storage: Pick<Storage, 'remove'>,
): Promise<void> {
  await database.transaction(async (manager) => {
    const job = (
      await queryRows<PendingBackgroundJob>(
        manager,
        'select * from event_deliveries_uuid_rows where id=$1 for update',
        [eventId],
      )
    )[0];
    if (!job || ['DELIVERED', 'PARKED'].includes(job.status)) return;
    if (job.attempts >= 8) {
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
    await manager.query('savepoint background_job_attempt');
    try {
      await executeBackgroundJob(manager, job, email, storage);
      await manager.query(
        "update event_deliveries set status='DELIVERED',delivered_at=now(),locked_until=null,last_error=null where id=$1",
        [eventId],
      );
      await manager.query('release savepoint background_job_attempt');
    } catch (error) {
      await manager.query('rollback to savepoint background_job_attempt');
      const failure =
        error instanceof BackgroundJobFailure
          ? error
          : new BackgroundJobFailure('DELIVERY_FAILED', false);
      await manager.query(
        `update event_deliveries set status=$2,last_error=$3,locked_until=null,available_at=$4 where id=$1`,
        [
          eventId,
          failure.permanent || job.attempts + 1 >= 8 ? 'PARKED' : 'FAILED',
          failure.code,
          new Date(
            Date.now() + Math.min(3600000, 1000 * 2 ** (job.attempts + 1)),
          ),
        ],
      );
    }
  });
}
