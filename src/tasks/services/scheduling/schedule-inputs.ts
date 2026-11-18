import { scheduleWriteResponse } from './schedule-write-response.js';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import type {
  AddDependencyDto,
  ScheduleOverrideDto,
  ScheduleRevisionDto,
} from '../../dtos/scheduling/scheduling.dto.js';
import { readProjectScheduleRevision } from '../../queries/scheduling/read-project-schedule-revision.js';
import {
  assertScheduleEditable,
  requireScheduleAdmin,
  scheduleTargetAccess,
  type ScheduleTargetKind,
} from '../../queries/scheduling/schedule-access.js';
import { requireManager } from '../../queries/shared/access.js';
import { parseCalendarDate } from '../../rules/scheduling/calendar.js';
import { recalculateProject } from './recalculate-project.js';
import {
  insertScheduleDependency,
  readScheduleDependency,
  readScheduleTarget,
  removeScheduleDependency,
  saveScheduleTarget,
} from './schedule-input-records.js';

export async function changeScheduleInputs(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: ScheduleTargetKind,
  id: string,
  scheduleOverrideDto: ScheduleOverrideDto,
) {
  const access = await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    id,
    userId,
  );
  requireManager(access);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'SCHEDULE_OVERRIDE',
    scope: kind === 'task' ? ('TASK' as const) : ('CHECKLIST' as const),
    taskId: kind === 'task' ? id : undefined,
    checklistEntryId: kind === 'checklist' ? id : undefined,
    idempotencyKey: scheduleOverrideDto.idempotencyKey,
  };
  const replay = await findSavedRequestResult(
    manager,
    scope,
    scheduleOverrideDto,
  );
  if (replay !== undefined)
    return scheduleWriteResponse(manager, projectId, replay, true, {
      kind,
      id,
    });
  for (const date of [
    scheduleOverrideDto.earliestStartDate,
    scheduleOverrideDto.manualStartDate,
    scheduleOverrideDto.manualFinishDate,
  ])
    if (date) parseCalendarDate(date);
  await assertScheduleEditable(manager, projectId, kind, id);
  const before = await readScheduleTarget(manager, projectId, kind, id);
  assertRevision(before.revision, scheduleOverrideDto.expectedRevision);
  await saveScheduleTarget(manager, kind, id, scheduleOverrideDto);
  const result = await recalculateProject(
    manager,
    projectId,
    userId,
    'MANUAL_OVERRIDE',
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: access.task.id,
    eventType: 'SCHEDULE_OVERRIDE',
    resourceType: kind.toUpperCase(),
    resourceId: id,
    before,
    after: scheduleOverrideDto,
    metadata: { reason: scheduleOverrideDto.reason, ...result },
  });
  await saveRequestResult(manager, scope, scheduleOverrideDto, result);
  return scheduleWriteResponse(manager, projectId, result, false, { kind, id });
}

export async function addDependency(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: ScheduleTargetKind,
  addDependencyDto: AddDependencyDto,
) {
  const access = await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    addDependencyDto.successorId,
    userId,
  );
  requireManager(access);
  await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    addDependencyDto.predecessorId,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'ADD_DEPENDENCY',
    scope: 'PROJECT' as const,
    idempotencyKey: addDependencyDto.idempotencyKey,
  };
  const payload = { kind, ...addDependencyDto };
  const replay = await findSavedRequestResult(manager, scope, payload);
  if (replay !== undefined)
    return scheduleWriteResponse(manager, projectId, replay, true);
  assertRevision(
    await readProjectScheduleRevision(manager, projectId),
    addDependencyDto.expectedRevision,
  );
  await assertScheduleEditable(
    manager,
    projectId,
    kind,
    addDependencyDto.successorId,
  );
  const edge = await insertScheduleDependency(
    manager,
    projectId,
    kind,
    addDependencyDto,
  );
  const result = {
    dependencyId: edge.id,
    ...(await recalculateProject(
      manager,
      projectId,
      userId,
      'DEPENDENCY_ADDED',
    )),
  };
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: access.task.id,
    eventType: 'DEPENDENCY_ADDED',
    resourceType: 'DEPENDENCY',
    resourceId: edge.id,
    after: addDependencyDto,
    metadata: result,
  });
  await saveRequestResult(manager, scope, payload, result);
  return scheduleWriteResponse(manager, projectId, result, false);
}

export async function deleteDependency(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: ScheduleTargetKind,
  id: string,
  scheduleRevisionDto: ScheduleRevisionDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'DELETE_DEPENDENCY',
    scope: 'PROJECT' as const,
    idempotencyKey: scheduleRevisionDto.idempotencyKey,
  };
  const payload = { kind, id, ...scheduleRevisionDto };
  const replay = await findSavedRequestResult(manager, scope, payload);
  if (replay !== undefined)
    return scheduleWriteResponse(manager, projectId, replay, true);
  assertRevision(
    await readProjectScheduleRevision(manager, projectId),
    scheduleRevisionDto.expectedRevision,
  );
  const edge = await readScheduleDependency(manager, projectId, kind, id);
  requireManager(
    await scheduleTargetAccess(
      manager,
      projectId,
      kind,
      edge.successor_id,
      userId,
    ),
  );
  await assertScheduleEditable(manager, projectId, kind, edge.successor_id);
  await removeScheduleDependency(manager, kind, id);
  const result = await recalculateProject(
    manager,
    projectId,
    userId,
    'DEPENDENCY_REMOVED',
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    visibility: 'PROJECT',
    eventType: 'DEPENDENCY_REMOVED',
    resourceType: 'DEPENDENCY',
    resourceId: id,
    before: edge,
    metadata: result,
  });
  await saveRequestResult(manager, scope, payload, result);
  return scheduleWriteResponse(manager, projectId, result, false);
}
