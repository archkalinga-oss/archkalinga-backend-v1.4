import type { Checklist } from '../entities/checklist.entity.js';
import type { TaskAssignee } from '../entities/task-assignee.entity.js';
import type { Task } from '../entities/task.entity.js';
import type { IProjectProgress } from './project-progress.interface.js';
import type { ITaskAccess } from './task-access.interface.js';

export interface ITaskDetailsReadData {
  taskAccess: ITaskAccess;
  taskEntity: Task;
  projectProgress: IProjectProgress;
  visibleTaskEntities: Task[];
  checklistEntities: Checklist[];
  checklistAttemptRows: Array<{ checklist_entry_id: string; outcome: string }>;
  projectMembershipRows: Array<{ id: string; user_id: string }>;
  assignmentEntities: TaskAssignee[];
  advisories: ReadonlyMap<string, string[]>;
  labelIds: string[];
}
