import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { withTaskActorTransaction } from '../../helpers/transactions/with-task-actor-transaction.js';
import type { TaskViewsOperations } from '../../interfaces/providers/task-views.js';
import { TASK_VIEWS } from '../../providers/views/task-views.provider.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';
import type { TaskSearchDto } from '../../dtos/views/task-search.dto.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';

@Injectable()
export class TaskViewsService {
  constructor(
    private readonly db: Database,
    @Inject(TASK_VIEWS) private readonly taskViews: TaskViewsOperations,
  ) {}

  getTaskView(
    projectId: string,
    userId: string,
    kind: 'tree' | 'board',
    input: ProjectViewDto,
  ) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskViews.getProjectView(manager, projectId, userId, kind, input),
    );
  }

  searchTasks(projectId: string, userId: string, input: TaskSearchDto) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskViews.searchTasks(manager, projectId, userId, input),
    );
  }

  listTaskDependencies(projectId: string, userId: string) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskViews.getProjectDependencies(manager, projectId, userId),
    );
  }

  listTaskActivity(projectId: string, userId: string, input: TaskPageDto) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskViews.listProjectActivity(manager, projectId, userId, input),
    );
  }
}
