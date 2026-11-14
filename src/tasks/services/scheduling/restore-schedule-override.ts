import type { EntityManager } from 'typeorm';
import { AuditEvent } from '../../../activity/entities/audit-event.entity.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { RestoreScheduleOverrideDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import { changeScheduleInputs } from './schedule-inputs.js';

export async function restoreScheduleOverride(
  manager: EntityManager,
  projectId: string,
  userId: string,
  eventId: string,
  restoreScheduleOverrideDto: RestoreScheduleOverrideDto,
) {
  const event = requireFound(
    await manager.findOne(AuditEvent, {
      where: {
        id: eventId,
        project: { id: projectId },
        eventType: 'SCHEDULE_OVERRIDE',
      },
    }),
  );
  if (!['TASK', 'CHECKLIST'].includes(event.resourceType))
    throw new DomainError('INVALID_OVERRIDE_HISTORY', 409);
  const prior = event.before;
  if (prior === null || typeof prior !== 'object' || Array.isArray(prior))
    throw new DomainError('INVALID_OVERRIDE_HISTORY', 409);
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
    event.resourceType === 'TASK' ? 'task' : 'checklist',
    requireFound(event.resourceId),
    {
      ...restoreScheduleOverrideDto,
      durationDays,
      earliestStartDate: date('earliestStartDate', 'earliest_start_date'),
      manualStartDate: date('manualStartDate', 'manual_start_date'),
      manualFinishDate: date('manualFinishDate', 'manual_finish_date'),
      reason: `Restore ${eventId}: ${restoreScheduleOverrideDto.reason}`,
    },
  );
}
