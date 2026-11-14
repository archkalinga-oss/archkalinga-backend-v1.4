import type { IProjectAccess } from './project-access.interface.js';

export interface ITaskCreationContext {
  access: IProjectAccess;
  assigneeUserIds: string[];
}
