import type { EntityManager } from 'typeorm';
import { routeTask } from './request-route.js';

/** Discover potential recipients without taking membership locks before identity locks. */
export async function createLockTargets(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  _userId: string,
): Promise<string[]> {
  const task = await routeTask(manager, projectId, taskId);
  const ids = task.reportee ? [task.reportee.id] : [];
  if (task.parentTask) {
    const parent = await routeTask(manager, projectId, task.parentTask.id);
    if (parent.reportee) ids.push(parent.reportee.id);
  }
  return ids;
}
