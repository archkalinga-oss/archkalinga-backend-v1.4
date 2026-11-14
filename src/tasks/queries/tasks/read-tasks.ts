import type { EntityManager } from 'typeorm';
import type { TaskListDto } from '../../dtos/tasks/task-list.dto.js';
import { hasPermission, requireProjectAccess } from '../shared/access.js';
import { filterVisibleTasks } from '../views/filter-task-views.js';
import { loadProjectProgress } from './calculate-project-progress.js';

import { buildTaskDetailsResponse } from './build-task-details-response.js';
import { loadTaskDetails } from './load-task-details.js';
import { visibleTasks } from './visible-tasks.js';

export { visibleTasks } from './visible-tasks.js';

export async function listTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
  page: TaskListDto,
) {
  const visible = await visibleTasks(manager, projectId, userId);
  const progress = await loadProjectProgress(manager, projectId);
  const tasks = await filterVisibleTasks(
    manager,
    projectId,
    visible,
    progress,
    page,
    false,
  );
  const access = await requireProjectAccess(manager, projectId, userId);
  return {
    items: tasks.slice(page.offset, page.offset + page.limit).map((task) => ({
      id: task.id,
      title: task.title,
      revision: task.revision,
      taskTypeId: task.taskType?.id ?? null,
      priorityId: task.priority?.id ?? null,
      severityId: task.severity?.id ?? null,
      ...progress.tasks.get(task.id),
    })),
    total: tasks.length,
    ...(hasPermission(access.permissions, 'tasks.read_all')
      ? { projectPercent: progress.projectPercent }
      : {}),
  };
}

export async function readTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
) {
  return buildTaskDetailsResponse(
    await loadTaskDetails(manager, projectId, taskId, userId),
  );
}
