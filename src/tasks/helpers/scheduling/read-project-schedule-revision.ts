import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';

export async function readProjectScheduleRevision(
  manager: EntityManager,
  projectId: string,
) {
  return requireFound(
    (
      await queryRows<{ schedule_input_revision: number }>(
        manager,
        'select schedule_input_revision from projects_uuid_rows where id=$1',
        [projectId],
      )
    )[0],
  ).schedule_input_revision;
}
