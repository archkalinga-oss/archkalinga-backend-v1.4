import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { listProjectActivity } from '../../queries/views/read-task-activity.js';
import { getProjectDependencies } from '../../queries/views/read-task-dependencies.js';
import { getProjectView } from '../../queries/views/read-task-views.js';
import { searchTasks } from '../../queries/views/search-tasks.js';
import { withTaskActorTransaction } from '../shared/with-task-actor-transaction.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';
import type { TaskSearchDto } from '../../dtos/views/task-search.dto.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';

@Injectable()
export class TaskViewsService {
  constructor(private readonly database: Database) {}

  getTaskView(
    projectId: string,
    userId: string,
    kind: 'tree' | 'board',
    projectViewDto: ProjectViewDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) =>
        getProjectView(manager, projectId, userId, kind, projectViewDto),
    );
  }

  searchTasks(projectId: string, userId: string, taskSearchDto: TaskSearchDto) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => searchTasks(manager, projectId, userId, taskSearchDto),
    );
  }

  listTaskDependencies(projectId: string, userId: string) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => getProjectDependencies(manager, projectId, userId),
    );
  }

  listTaskActivity(
    projectId: string,
    userId: string,
    taskPageDto: TaskPageDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => listProjectActivity(manager, projectId, userId, taskPageDto),
    );
  }
}
