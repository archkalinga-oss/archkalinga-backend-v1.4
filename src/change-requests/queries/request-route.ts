import { IsNull, type EntityManager } from 'typeorm';
import { Task } from '../../tasks/entities/task.entity.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import type { RequestRouteLevel } from '../interfaces/request-route-level.js';

export async function routeTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
) {
  return requireFound(
    await manager.findOne(Task, {
      where: { id: taskId, project: { id: projectId }, deletedAt: IsNull() },
      relations: { reportee: true, parentTask: true },
      select: {
        pkid: true,
        id: true,
        reportee: { id: true, pkid: true },
        parentTask: { id: true, pkid: true },
      },
    }),
  );
}

export async function initialRequestRoute(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  isAssignee: boolean,
): Promise<RequestRouteLevel[]> {
  const task = await routeTask(manager, projectId, taskId);
  if (isAssignee) return [{ taskId, userId: requireFound(task.reportee).id }];
  if (requireFound(task.reportee).id !== userId)
    throw new DomainError('TASK_PARTICIPANT_REQUIRED', 403);
  if (!task.parentTask) throw new DomainError('ROOT_REQUEST_CANNOT_ESCALATE');
  const parent = await routeTask(manager, projectId, task.parentTask.id);
  return [{ taskId: parent.id, userId: requireFound(parent.reportee).id }];
}

export async function nextRequestLevel(
  manager: EntityManager,
  projectId: string,
  route: RequestRouteLevel[],
  index: number,
): Promise<RequestRouteLevel | null> {
  if (route.length >= 2000)
    throw new DomainError('REQUEST_HIERARCHY_LIMIT', 422);
  const level = route[index];
  if (!level) return null;
  const task = await routeTask(manager, projectId, level.taskId);
  if (!task.parentTask) return null;
  const parent = await routeTask(manager, projectId, task.parentTask.id);
  if (route.some((entry) => entry.taskId === parent.id))
    throw new DomainError('REQUEST_HIERARCHY_CHANGED');
  return { taskId: parent.id, userId: requireFound(parent.reportee).id };
}
