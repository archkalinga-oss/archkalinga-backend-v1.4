import type { EntityManager } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { TaskAssignee } from '../../tasks/entities/task-assignee.entity.js';
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { canReadRequest } from '../workflows/change-request.workflow.js';
import { changeRequestRead } from './relation-reads.js';
import { nextRequestLevel, routeTask } from './request-route.js';
import { requestWork } from './request-work.js';

export async function getChangeRequestAccess(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const project = await requireProjectAccess(manager, projectId, userId);
  const request = requireFound(
    await manager.findOne(ChangeRequest, {
      ...changeRequestRead,
      where: { id, project: { id: projectId } },
    }),
  );
  const task = await routeTask(
    manager,
    projectId,
    requireFound(request.task).id,
  );
  const assignee = await manager.existsBy(TaskAssignee, {
    status: 'ACCEPTED',
    task: { id: task.id },
    user: { id: userId },
  });
  const requester =
    requireFound(request.createdBy).id === userId &&
    (assignee || requireFound(task.reportee).id === userId);
  const level = request.route[request.currentLevel];
  const currentTask = level
    ? await routeTask(manager, projectId, level.taskId)
    : null;
  const currentReportee = currentTask
    ? requireFound(currentTask.reportee).id
    : null;
  const routeParticipant = request.route.some(
    (entry) => entry.userId === userId,
  );
  const relationships = {
    reportee: routeParticipant,
    assignee: requester,
    requester,
    atRequester: request.currentLevel === -1,
    current: level
      ? level.userId === userId && currentReportee === userId
      : requester,
    canTransfer: Boolean(
      level && currentReportee === userId && level.userId !== userId,
    ),
    canEscalate: Boolean(currentTask?.parentTask),
    canReturn: request.currentLevel < request.route.length - 1,
    workComplete: false,
  };
  if (!canReadRequest(relationships)) throw new DomainError('NOT_FOUND', 404);
  const work = await requestWork(manager, projectId, id);
  const required = work.filter((entry) => entry.requiredForResolution);
  relationships.workComplete =
    required.every((entry) => entry.completed) &&
    (!request.workRequired || required.length > 0);
  const next =
    relationships.canEscalate &&
    request.currentLevel === request.route.length - 1
      ? await nextRequestLevel(
          manager,
          projectId,
          request.route,
          request.currentLevel,
        )
      : null;
  return { project, request, task, currentTask, relationships, next, work };
}

export function requestResponse(request: ChangeRequest) {
  return {
    id: request.id,
    projectId: requireFound(request.project).id,
    taskId: requireFound(request.task).id,
    createdByUserId: requireFound(request.createdBy).id,
    title: request.title,
    reason: request.reason,
    impactType: request.impactType,
    priority: request.priority,
    costImpact: request.costImpact,
    timeImpactDays: request.timeImpactDays,
    proposedChanges: request.proposedChanges,
    status: request.status,
    workRequired: request.workRequired,
    route: request.route.map(({ taskId, userId }) => ({ taskId, userId })),
    currentLevel: request.currentLevel,
    currentResponsibleUserId:
      request.route[request.currentLevel]?.userId ??
      requireFound(request.createdBy).id,
    closureReason: request.closureReason,
    resolution: request.resolution,
    resolvedByUserId: request.resolvedBy?.id ?? null,
    resolvedAt: request.resolvedAt,
    revision: request.revision,
    updatedAt: request.updatedAt,
    createdAt: request.createdAt,
  };
}
