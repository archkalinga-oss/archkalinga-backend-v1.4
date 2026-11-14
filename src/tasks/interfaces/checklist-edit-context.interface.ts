import type { Checklist } from '../entities/checklist.entity.js';
import type { Task } from '../entities/task.entity.js';
import type { IStagedTaskFile } from './staged-task-file.interface.js';

export interface IChecklistEditContext {
  projectId: string;
  userId: string;
  task: Task;
  existingById: ReadonlyMap<string, Checklist>;
  uploads: IStagedTaskFile[];
  preserveRanks: boolean;
}
