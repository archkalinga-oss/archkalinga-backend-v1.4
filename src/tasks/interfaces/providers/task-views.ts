import type { getProjectView } from '../../queries/views/read-task-views.js';
import type { searchTasks } from '../../queries/views/search-tasks.js';
import type { getProjectDependencies } from '../../queries/views/read-task-dependencies.js';
import type { listProjectActivity } from '../../queries/views/read-task-activity.js';

export interface TaskViewsOperations {
  getProjectView: typeof getProjectView;
  searchTasks: typeof searchTasks;
  getProjectDependencies: typeof getProjectDependencies;
  listProjectActivity: typeof listProjectActivity;
}
