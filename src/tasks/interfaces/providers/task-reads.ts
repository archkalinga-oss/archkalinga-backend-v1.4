import type { readTask, listTasks } from '../../queries/tasks/read-tasks.js';

export interface TaskReadsOperations {
  readTask: typeof readTask;
  listTasks: typeof listTasks;
}
