import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { requireTaskAccess } from '../shared/access.js';

export async function readTaskFormDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
) {
  const taskDependencyEntities = await manager.find(TaskDependency, {
    where: { project: { id: projectId }, successor: { id: taskId } },
    relations: { predecessor: true },
    select: { predecessor: { id: true, pkid: true } },
    order: { id: 'ASC' },
  });
  // Fail closed rather than return a partial collection that would erase hidden edges on save.
  for (const edge of taskDependencyEntities)
    await requireTaskAccess(
      manager,
      projectId,
      requireFound(edge.predecessor).id,
      userId,
    );
  const checklistDependencyEntities = await manager.find(ChecklistDependency, {
    where: {
      project: { id: projectId },
      predecessor: { task: { id: taskId } },
      successor: { task: { id: taskId } },
    },
    relations: { predecessor: true, successor: true },
    select: {
      predecessor: { id: true, pkid: true },
      successor: { id: true, pkid: true },
    },
    order: { id: 'ASC' },
  });
  return {
    taskDependencies: taskDependencyEntities.map((edge) => ({
      predecessorTaskId: requireFound(edge.predecessor).id,
      type: edge.type,
      lagDays: Number(edge.lagDays),
    })),
    dependencies: checklistDependencyEntities.map((edge) => ({
      predecessor: requireFound(edge.predecessor).id,
      successor: requireFound(edge.successor).id,
      type: edge.type,
      lagDays: Number(edge.lagDays),
    })),
  };
}
