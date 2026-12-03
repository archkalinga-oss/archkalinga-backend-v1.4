import { type EntityManager } from 'typeorm';
import { Task } from '../../tasks/entities/task.entity.js';
import { loadProjectProgress } from '../../tasks/queries/tasks/calculate-project-progress.js';

export async function requestWork(
  manager: EntityManager,
  projectId: string,
  requestId: string,
) {
  const tasks = await manager.find(Task, {
    where: {
      project: { id: projectId },
      relatedChangeRequest: { id: requestId },
    },
    select: {
      id: true,
      pkid: true,
      requiredForResolution: true,
      deletedAt: true,
    },
    order: { createdAt: 'ASC', id: 'ASC' },
  });
  const progress = await loadProjectProgress(manager, projectId);
  return tasks.map((task) => ({
    taskId: task.id,
    requiredForResolution: task.requiredForResolution,
    completed:
      task.deletedAt === null && progress.tasks.get(task.id)?.stage === 'DONE',
  }));
}
