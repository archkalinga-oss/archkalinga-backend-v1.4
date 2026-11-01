import { type EntityManager } from 'typeorm';
import { visibleTasks } from '../tasks/read-tasks.js';
import { loadProjectProgress } from '../tasks/calculate-project-progress.js';

import { filterVisibleTasks } from './filter-task-views.js';
import { treeItems } from './read-task-tree.js';
import { checklistBoard } from './read-checklist-board.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';

export async function getProjectView(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: 'tree' | 'board',
  input: ProjectViewDto,
) {
  const visible = await visibleTasks(manager, projectId, userId);
  const progress = await loadProjectProgress(manager, projectId);
  const filtered = await filterVisibleTasks(
    manager,
    projectId,
    visible,
    progress,
    input,
    kind === 'board',
  );
  if (kind === 'board')
    return checklistBoard(
      manager,
      projectId,
      userId,
      filtered,
      progress,
      input,
    );
  return {
    items: await treeItems(
      manager,
      projectId,
      visible,
      filtered.slice(input.offset, input.offset + input.limit),
      progress,
    ),
  };
}
