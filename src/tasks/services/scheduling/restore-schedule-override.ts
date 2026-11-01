import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';
import type { RestoreScheduleOverrideDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import { changeScheduleInputs } from './schedule-inputs.js';

export async function restoreScheduleOverride(
  manager: EntityManager,
  projectId: string,
  userId: string,
  eventId: string,
  input: RestoreScheduleOverrideDto,
) {
  const event = requireFound(
    (
      await queryRows<{
        before: Record<string, unknown>;
        resource_type: string;
        resource_id: string;
      }>(
        manager,
        "select * from audit_events_uuid_rows where id=$1 and project_id=$2 and event_type='SCHEDULE_OVERRIDE'",
        [eventId, projectId],
      )
    )[0],
  );
  if (!['TASK', 'CHECKLIST'].includes(event.resource_type))
    throw new DomainError('INVALID_OVERRIDE_HISTORY', 409);
  const prior = event.before;
  const date = (camel: string, snake: string): string | null => {
    const value = prior[camel] ?? prior[snake];
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string')
      throw new DomainError('INVALID_OVERRIDE_HISTORY', 409);
    return value;
  };
  const durationDays = Number(prior.durationDays ?? prior.duration_days ?? 1);
  if (
    !Number.isInteger(durationDays) ||
    durationDays < 1 ||
    durationDays > 10000
  )
    throw new DomainError('INVALID_OVERRIDE_HISTORY', 409);
  return changeScheduleInputs(
    manager,
    projectId,
    userId,
    event.resource_type === 'TASK' ? 'task' : 'checklist',
    event.resource_id,
    {
      ...input,
      durationDays,
      earliestStartDate: date('earliestStartDate', 'earliest_start_date'),
      manualStartDate: date('manualStartDate', 'manual_start_date'),
      manualFinishDate: date('manualFinishDate', 'manual_finish_date'),
      reason: `Restore ${eventId}: ${input.reason}`,
    },
  );
}
