import type { EntityManager } from 'typeorm';
import { queryRows } from '../../../database/query.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { requireScheduleAdmin } from './schedule-access.js';

export async function readProjectCalendar(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const project = requireFound(
    (
      await queryRows<{ schedule_input_revision: number }>(
        manager,
        'select schedule_input_revision from projects_uuid_rows where id=$1',
        [projectId],
      )
    )[0],
  );
  const calendar = (
    await queryRows<{
      id: string;
      revision: number;
      timezone: string;
      work_week: number[];
      hours_per_day: string;
    }>(
      manager,
      'select * from project_calendars_uuid_rows where project_id=$1',
      [projectId],
    )
  )[0];
  const exceptions = calendar
    ? await queryRows<{
        date: string;
        working: boolean;
        reason: string | null;
      }>(
        manager,
        'select date::text as date,working,reason from project_calendar_exceptions_uuid_rows where calendar_id=$1 order by date limit 3661',
        [calendar.id],
      )
    : [];
  if (exceptions.length > 3660)
    throw new DomainError('SCHEDULE_GRAPH_LIMIT', 422);
  return {
    calendarId: calendar?.id ?? null,
    calendarRevision: calendar?.revision ?? 0,
    inputRevision: project.schedule_input_revision,
    timezone: calendar?.timezone ?? 'UTC',
    workingWeekdays: calendar?.work_week ?? [1, 2, 3, 4, 5],
    hoursPerDay: Number(calendar?.hours_per_day ?? 8),
    exceptions,
  };
}
