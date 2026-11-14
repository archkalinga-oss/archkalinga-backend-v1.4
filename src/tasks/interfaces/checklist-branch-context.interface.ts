import type { Checklist } from '../entities/checklist.entity.js';
import type { ITaskAccess } from './task-access.interface.js';

export interface IChecklistBranchContext {
  entry: Checklist;
  access: ITaskAccess;
}
