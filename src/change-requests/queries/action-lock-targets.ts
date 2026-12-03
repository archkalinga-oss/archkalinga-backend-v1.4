import type { EntityManager } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { changeRequestRead } from './relation-reads.js';
import { routeTask } from './request-route.js';
import type { ChangeRequestActionDto } from '../dtos/change-request.dto.js';

/** Discover every route identity before project locking; service rechecks after locking. */
export async function actionLockTargets(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  _input: ChangeRequestActionDto,
): Promise<string[]> {
  const request = await manager.findOne(ChangeRequest, {
    ...changeRequestRead,
    where: { id: requestId, project: { id: projectId } },
  });
  if (!request) return [];
  const targets = request.route.map((entry) => entry.userId);
  if (request.createdBy) targets.push(request.createdBy.id);
  for (const level of request.route) {
    const task = await routeTask(manager, projectId, level.taskId);
    if (task.reportee) targets.push(task.reportee.id);
  }
  const level = request.route[request.currentLevel];
  if (level) {
    const task = await routeTask(manager, projectId, level.taskId);
    if (task.parentTask) {
      const parent = await routeTask(manager, projectId, task.parentTask.id);
      if (parent.reportee) targets.push(parent.reportee.id);
    }
  }
  return [...new Set(targets)];
}
