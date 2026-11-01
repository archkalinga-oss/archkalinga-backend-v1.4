import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { queryRows } from '../../../database/query.js';
import type { ChangeCalendarDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import type { PlanningProject } from '../../interfaces/planning-project.js';
import { requireScheduleAdmin } from '../../queries/scheduling/schedule-access.js';
import { parseCalendarDate } from '../../rules/calendar.js';
import { recalculateProject } from './recalculate-project.js';

export async function changeProjectCalendar(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: ChangeCalendarDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CHANGE_CALENDAR',
    scope: 'PROJECT' as const,
    idempotencyKey: input.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, input);
  if (replay !== undefined) return replay;
  const project = requireFound(
    (
      await queryRows<PlanningProject>(
        manager,
        'select * from projects_uuid_rows where id=$1',
        [projectId],
      )
    )[0],
  );
  assertRevision(project.schedule_input_revision, input.expectedRevision);
  for (const exception of input.exceptions) parseCalendarDate(exception.date);
  const before = (
    await queryRows<{ id: string; revision: number }>(
      manager,
      'select * from project_calendars_uuid_rows where project_id=$1',
      [projectId],
    )
  )[0];
  const calendar = requireFound(
    (
      await queryRows<{ id: string; revision: number }>(
        manager,
        `insert into project_calendars(project_pkid,timezone,work_week,hours_per_day) values((select pkid from projects where id=$1),$2,$3,$4)
 on conflict(project_pkid) do update set timezone=excluded.timezone,work_week=excluded.work_week,hours_per_day=excluded.hours_per_day,revision=project_calendars.revision+1,updated_at=now() returning project_calendars.id,(select id from projects ref where ref.pkid=project_calendars.project_pkid) as project_id,project_calendars.timezone,project_calendars.work_week,project_calendars.hours_per_day,project_calendars.revision,project_calendars.updated_at,project_calendars.created_at`,
        [
          projectId,
          input.timezone,
          input.workingWeekdays,
          String(input.hoursPerDay),
        ],
      )
    )[0],
  );
  await manager.query(
    'delete from project_calendar_exceptions where calendar_pkid=(select pkid from project_calendars where id=$1)',
    [calendar.id],
  );
  for (const exception of input.exceptions)
    await manager.query(
      'insert into project_calendar_exceptions(project_pkid,calendar_pkid,date,working,reason) values((select pkid from projects where id=$1),(select pkid from project_calendars where id=$2),$3,$4,$5)',
      [
        projectId,
        calendar.id,
        exception.date,
        exception.working,
        exception.reason ?? null,
      ],
    );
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
    after: calendar,
    metadata: { reason: input.reason, ...result },
  });
  await saveRequestResult(manager, scope, input, result);
  return result;
}
