import type { TaskUpdatesOperations } from '../../interfaces/providers/task-updates.js';
import type { ValueProvider } from '@nestjs/common';
import { applyTaskUpdate } from '../../services/updates/task-updates.js';

export const TASK_UPDATES = Symbol('TASK_UPDATES');

export const taskUpdates: TaskUpdatesOperations = { applyTaskUpdate };

export const taskUpdatesProvider: ValueProvider<typeof taskUpdates> = {
  provide: TASK_UPDATES,
  useValue: taskUpdates,
};
