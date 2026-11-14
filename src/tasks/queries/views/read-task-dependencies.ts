import { In, IsNull, type EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import {
  checklistDependencyResponseRelations,
  publicChecklistDependencyFields,
} from '../scheduling/public-checklist-dependency-fields.js';
import {
  publicTaskDependencyFields,
  taskDependencyResponseRelations,
} from '../scheduling/public-task-dependency-fields.js';
import { visibleTasks } from '../tasks/read-tasks.js';

import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';

export async function getProjectDependencies(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const visible = (await visibleTasks(manager, projectId, userId)).map(
    (task) => task.id,
  );
  const entries = visible.length
    ? await manager.find(Checklist, {
        where: {
          project: { id: projectId },
          task: { id: In(visible) },
          deletedAt: IsNull(),
        },
        select: { pkid: true, id: true },
      })
    : [];
  const tasks = visible.length
    ? await manager.find(TaskDependency, {
        ...taskDependencyResponseRelations,
        where: {
          project: { id: projectId },
          predecessor: { id: In(visible) },
          successor: { id: In(visible) },
        },
        order: { id: 'ASC' },
        take: 10001,
      })
    : [];
  const entryIds = entries.map((entry) => entry.id);
  const checklist = entryIds.length
    ? await manager.find(ChecklistDependency, {
        ...checklistDependencyResponseRelations,
        where: {
          project: { id: projectId },
          predecessor: { id: In(entryIds) },
          successor: { id: In(entryIds) },
        },
        order: { id: 'ASC' },
        take: 10001,
      })
    : [];
  if (tasks.length + checklist.length > 10000)
    throw new DomainError('DEPENDENCY_GRAPH_LIMIT', 422);
  return {
    tasks: tasks.map(publicTaskDependencyFields),
    checklist: checklist.map(publicChecklistDependencyFields),
  };
}
