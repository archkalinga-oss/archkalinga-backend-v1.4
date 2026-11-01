import type { TaskViewsOperations } from '../../interfaces/providers/task-views.js';
import type { ValueProvider } from '@nestjs/common';
import { getProjectView } from '../../queries/views/read-task-views.js';
import { searchTasks } from '../../queries/views/search-tasks.js';
import { getProjectDependencies } from '../../queries/views/read-task-dependencies.js';
import { listProjectActivity } from '../../queries/views/read-task-activity.js';

export const TASK_VIEWS = Symbol('TASK_VIEWS');

export const taskViews: TaskViewsOperations = {
  getProjectView,
  searchTasks,
  getProjectDependencies,
  listProjectActivity,
};

export const taskViewsProvider: ValueProvider<typeof taskViews> = {
  provide: TASK_VIEWS,
  useValue: taskViews,
};
