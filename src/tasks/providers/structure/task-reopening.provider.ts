import type { TaskReopeningOperations } from '../../interfaces/providers/task-reopening.js';
import type { ValueProvider } from '@nestjs/common';
import { reopenTask } from '../../services/structure/reopen-task.js';

export const TASK_REOPENING = Symbol('TASK_REOPENING');

export const taskReopening: TaskReopeningOperations = { reopenTask };

export const taskReopeningProvider: ValueProvider<typeof taskReopening> = {
  provide: TASK_REOPENING,
  useValue: taskReopening,
};
