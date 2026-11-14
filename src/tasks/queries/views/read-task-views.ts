import { type EntityManager } from 'typeorm';
import { loadProjectProgress } from '../tasks/calculate-project-progress.js';
import { visibleTasks } from '../tasks/read-tasks.js';

import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';
import { filterVisibleTasks } from './filter-task-views.js';
import { checklistBoard } from './read-checklist-board.js';
import { treeItems } from './read-task-tree.js';

export async function getProjectView(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: 'tree' | 'board',
  projectViewDto: ProjectViewDto,
) {
  const visible = await visibleTasks(manager, projectId, userId);
  const progress = await loadProjectProgress(manager, projectId);
  const filtered = await filterVisibleTasks(
    manager,
    projectId,
    visible,
    progress,
    projectViewDto,
    kind === 'board',
  );
  if (kind === 'board')
    return checklistBoard(
      manager,
      projectId,
      userId,
      filtered,
      progress,
      projectViewDto,
    );
  return {
    items: await treeItems(
      manager,
      projectId,
      visible,
      filtered.slice(
        projectViewDto.offset,
        projectViewDto.offset + projectViewDto.limit,
      ),
      progress,
    ),
  };
}
