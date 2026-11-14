import type { TaskDocumentTarget } from './task-document-target.js';

export interface ITaskDocumentEditContext {
  projectId: string;
  taskId: string;
  userId: string;
  target: TaskDocumentTarget;
}
