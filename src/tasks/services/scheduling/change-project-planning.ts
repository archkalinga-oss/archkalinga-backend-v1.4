import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { queryRows } from '../../../database/query.js';
import type { ChangePlanningDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import type { PlanningProject } from '../../interfaces/planning-project.js';
import { requireScheduleAdmin } from '../../queries/scheduling/schedule-access.js';
import { parseCalendarDate } from '../../rules/calendar.js';
import { recalculateProject } from './recalculate-project.js';

export async function changeProjectPlanning(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: ChangePlanningDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CHANGE_PROJECT_PLANNING',
    scope: 'PROJECT' as const,
    idempotencyKey: input.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, input);
  if (replay !== undefined) return replay;
  const project = requireFound(
    (
      await queryRows<PlanningProject>(
        manager,
        'select *,planned_start_date::text as planned_start_date,required_finish_date::text as required_finish_date from projects_uuid_rows where id=$1',
        [projectId],
      )
    )[0],
  );
  assertRevision(project.revision, input.expectedRevision);
  parseCalendarDate(input.plannedStartDate);
  if (input.requiredFinishDate) parseCalendarDate(input.requiredFinishDate);
  const before = {
    plannedStartDate: project.planned_start_date,
    requiredFinishDate: project.required_finish_date,
  };
  const after = {
    plannedStartDate: input.plannedStartDate,
    requiredFinishDate: input.requiredFinishDate,
  };
  await manager.query(
    'update projects set planned_start_date=$2,required_finish_date=$3 where id=$1',
    [projectId, input.plannedStartDate, input.requiredFinishDate],
  );
  const result = {
    ...(await recalculateProject(
      manager,
      projectId,
      userId,
      'PROJECT_PLANNING_CHANGED',
    )),
    projectRevision: project.revision + 1,
  };
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    visibility: 'PROJECT',
    eventType: 'PROJECT_PLANNING_CHANGED',
    resourceType: 'PROJECT',
    resourceId: projectId,
    before,
    after,
    metadata: { reason: input.reason, ...result },
  });
  await saveRequestResult(manager, scope, input, result);
  return result;
}
