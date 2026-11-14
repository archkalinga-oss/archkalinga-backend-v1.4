import type { Task } from '../entities/task.entity.js';
import type { ICreatedChecklistIdentity } from './created-checklist-identity.interface.js';

export interface ICreatedTaskRecords {
  task: Task;
  checklistEntries: ICreatedChecklistIdentity[];
}
