import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { ProjectCalendarException } from '../../entities/project-calendar-exception.entity.js';
import { ProjectCalendar } from '../../entities/project-calendar.entity.js';
import { requireScheduleAdmin } from './schedule-access.js';

export async function readProjectCalendar(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const project = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      select: { pkid: true, scheduleInputRevision: true },
    }),
  );
  const calendar = await manager.findOne(ProjectCalendar, {
    where: { project: { id: projectId } },
  });
  const exceptions = calendar
    ? await manager.find(ProjectCalendarException, {
        where: { calendar: { id: calendar.id } },
        select: { pkid: true, date: true, working: true, reason: true },
        order: { date: 'ASC' },
        take: 3661,
      })
    : [];
  if (exceptions.length > 3660)
    throw new DomainError('SCHEDULE_GRAPH_LIMIT', 422);
  return {
    calendarId: calendar?.id ?? null,
    calendarRevision: calendar?.revision ?? 0,
    inputRevision: project.scheduleInputRevision,
    timezone: calendar?.timezone ?? 'UTC',
    workingWeekdays: calendar?.workWeek ?? [1, 2, 3, 4, 5],
    hoursPerDay: Number(calendar?.hoursPerDay ?? 8),
    exceptions: exceptions.map((row) => ({
      date: row.date,
      working: row.working,
      reason: row.reason,
    })),
  };
}
