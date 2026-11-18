import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskScheduleCalculationRun } from '../../entities/task-schedule-calculation-run.entity.js';

/** Only interpretation facts cross the ordinary-reader boundary, never the graph snapshot. */
export function scheduleCalendarSummary(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== 'object' || !('calendar' in snapshot))
    return null;
  const calendar = snapshot.calendar;
  if (
    !calendar ||
    typeof calendar !== 'object' ||
    !('timezone' in calendar) ||
    typeof calendar.timezone !== 'string' ||
    !('workingWeekdays' in calendar) ||
    !Array.isArray(calendar.workingWeekdays)
  )
    return null;
  return {
    timezone: calendar.timezone,
    workingWeekdays: calendar.workingWeekdays.filter(
      (day: unknown): day is number => typeof day === 'number',
    ),
    hoursPerDay:
      'hoursPerDay' in calendar && typeof calendar.hoursPerDay === 'number'
        ? calendar.hoursPerDay
        : 8,
    dateBasis: 'WORKING_DAYS' as const,
    datesAreInstants: false,
  };
}

export async function readScheduleCalendarSummary(
  manager: EntityManager,
  projectId: string,
  runId: string,
) {
  const run = requireFound(
    await manager
      .createQueryBuilder(TaskScheduleCalculationRun, 'run')
      .innerJoin('run.project', 'project', 'project.id=:projectId', {
        projectId,
      })
      .select('run.inputSnapshot', 'snapshot')
      .where('run.id=:runId', { runId })
      .getRawOne<{ snapshot: unknown }>(),
  );
  return scheduleCalendarSummary(run.snapshot);
}
