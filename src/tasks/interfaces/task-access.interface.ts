import type { IProjectAccess } from './project-access.interface.js';
import type { ITaskAccessSnapshot } from './task-access-snapshot.interface.js';

export interface ITaskAccess {
  project: IProjectAccess;
  task: ITaskAccessSnapshot;
  isAssignee: boolean;
  isReportee: boolean;
  canManage: boolean;
}
