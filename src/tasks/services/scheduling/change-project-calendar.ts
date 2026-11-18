import { scheduleWriteResponse } from './schedule-write-response.js';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { ChangeCalendarDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import { ProjectCalendarException } from '../../entities/project-calendar-exception.entity.js';
import { ProjectCalendar } from '../../entities/project-calendar.entity.js';
import { requireScheduleAdmin } from '../../queries/scheduling/schedule-access.js';
import { parseCalendarDate } from '../../rules/scheduling/calendar.js';
import { recalculateProject } from './recalculate-project.js';

export async function changeProjectCalendar(
  manager: EntityManager,
  projectId: string,
  userId: string,
  changeCalendarDto: ChangeCalendarDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CHANGE_CALENDAR',
    scope: 'PROJECT' as const,
    idempotencyKey: changeCalendarDto.idempotencyKey,
  };
  const replay = await findSavedRequestResult(
    manager,
    scope,
    changeCalendarDto,
  );
  if (replay !== undefined)
    return scheduleWriteResponse(manager, projectId, replay, true);
  const project = requireFound(
    await manager.findOne(Project, { where: { id: projectId } }),
  );
  assertRevision(
    project.scheduleInputRevision,
    changeCalendarDto.expectedRevision,
  );
  for (const exception of changeCalendarDto.exceptions)
    parseCalendarDate(exception.date);
  const previous = await manager.findOne(ProjectCalendar, {
    where: { project: { id: projectId } },
  });
  const before = previous
    ? calendarAuditFields(previous, projectId)
    : undefined;
  const calendar = await saveProjectCalendar(
    manager,
    project,
    changeCalendarDto,
    previous,
  );
  await manager.delete(ProjectCalendarException, {
    calendar: { pkid: calendar.pkid },
  });
  for (const exception of changeCalendarDto.exceptions) {
    const row = new ProjectCalendarException();
    row.project = project;
    row.calendar = calendar;
    row.date = exception.date;
    row.working = exception.working;
    row.reason = exception.reason ?? null;
    await manager.save(row);
  }
  const result = await recalculateProject(
    manager,
    projectId,
    userId,
    'CALENDAR_CHANGED',
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    visibility: 'PROJECT',
    eventType: 'CALENDAR_CHANGED',
    resourceType: 'CALENDAR',
    resourceId: calendar.id,
    before,
    after: calendarAuditFields(calendar, projectId),
    metadata: { reason: changeCalendarDto.reason, ...result },
  });
  await saveRequestResult(manager, scope, changeCalendarDto, result);
  return scheduleWriteResponse(manager, projectId, result, false);
}

async function saveProjectCalendar(
  manager: EntityManager,
  project: Project,
  changeCalendarDto: ChangeCalendarDto,
  previous: ProjectCalendar | null,
) {
  const values = {
    timezone: changeCalendarDto.timezone,
    workWeek: changeCalendarDto.workingWeekdays,
    hoursPerDay: String(changeCalendarDto.hoursPerDay),
  };
  if (previous) {
    await manager
      .createQueryBuilder()
      .update(ProjectCalendar)
      .set({
        ...values,
        revision: () => 'revision + 1',
        updatedAt: () => 'CURRENT_TIMESTAMP',
      })
      .where({ id: previous.id })
      .execute();
    return requireFound(
      await manager.findOne(ProjectCalendar, { where: { id: previous.id } }),
    );
  }
  const calendar = new ProjectCalendar();
  Object.assign(calendar, values);
  calendar.project = project;
  await manager.save(calendar);
  return requireFound(
    await manager.findOne(ProjectCalendar, { where: { id: calendar.id } }),
  );
}

function calendarAuditFields(calendar: ProjectCalendar, projectId: string) {
  return {
    id: calendar.id,
    project_id: projectId,
    timezone: calendar.timezone,
    work_week: calendar.workWeek,
    hours_per_day: calendar.hoursPerDay,
    revision: calendar.revision,
    updated_at: calendar.updatedAt,
    created_at: calendar.createdAt,
  };
}
