import type { TaskReadsOperations } from '../../interfaces/providers/task-reads.js';
import type { ValueProvider } from '@nestjs/common';
import { readTask, listTasks } from '../../queries/tasks/read-tasks.js';

export const TASK_READS = Symbol('TASK_READS');

export const taskReads: TaskReadsOperations = { readTask, listTasks };

export const taskReadsProvider: ValueProvider<typeof taskReads> = {
  provide: TASK_READS,
  useValue: taskReads,
};
