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
import type { ChangePlanningDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import { requireScheduleAdmin } from '../../queries/scheduling/schedule-access.js';
import { parseCalendarDate } from '../../rules/scheduling/calendar.js';
import { recalculateProject } from './recalculate-project.js';

export async function changeProjectPlanning(
  manager: EntityManager,
  projectId: string,
  userId: string,
  changePlanningDto: ChangePlanningDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CHANGE_PROJECT_PLANNING',
    scope: 'PROJECT' as const,
    idempotencyKey: changePlanningDto.idempotencyKey,
  };
  const replay = await findSavedRequestResult(
    manager,
    scope,
    changePlanningDto,
  );
  if (replay !== undefined)
    return scheduleWriteResponse(manager, projectId, replay, true);
  const project = requireFound(
    await manager.findOne(Project, { where: { id: projectId } }),
  );
  assertRevision(project.revision, changePlanningDto.expectedRevision);
  parseCalendarDate(changePlanningDto.plannedStartDate);
  if (changePlanningDto.requiredFinishDate)
    parseCalendarDate(changePlanningDto.requiredFinishDate);
  const before = {
    plannedStartDate: project.plannedStartDate,
    requiredFinishDate: project.requiredFinishDate,
  };
  const after = {
    plannedStartDate: changePlanningDto.plannedStartDate,
    requiredFinishDate: changePlanningDto.requiredFinishDate,
  };
  await manager.update(
    Project,
    { id: projectId },
    {
      plannedStartDate: changePlanningDto.plannedStartDate,
      requiredFinishDate: changePlanningDto.requiredFinishDate ?? null,
    },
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
    metadata: { reason: changePlanningDto.reason, ...result },
  });
  await saveRequestResult(manager, scope, changePlanningDto, result);
  return scheduleWriteResponse(manager, projectId, result, false);
}
