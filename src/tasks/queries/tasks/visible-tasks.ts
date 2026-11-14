import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { Task } from '../../entities/task.entity.js';
import { hasPermission, requireProjectAccess } from '../shared/access.js';
import { taskResponseRelations } from './public-task-fields.js';

export async function visibleTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const tasks = await manager.find(Task, {
    ...taskResponseRelations,
    where: { project: { id: projectId }, deletedAt: IsNull() },
    order: { rank: 'ASC', id: 'ASC' },
  });
  if (tasks.length > 2000) throw new DomainError('WORK_GRAPH_LIMIT', 422);
  if (hasPermission(access.permissions, 'tasks.read_all')) return tasks;
  const assignments = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: {
      project: { id: projectId },
      user: { id: userId },
      status: 'ACCEPTED',
    },
  });
  const visible = new Set(assignments.map((row) => row.task!.id));
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  for (const task of tasks) {
    let current: Task | undefined = task;
    const seen = new Set<string>();
    while (current) {
      if (seen.has(current.id)) throw new DomainError('HIERARCHY_CYCLE');
      seen.add(current.id);
      if (current.reportee!.id === userId) {
        visible.add(task.id);
        break;
      }
      current = tasksById.get(current.parentTask?.id ?? '');
    }
  }
  return tasks.filter((task) => visible.has(task.id));
}
