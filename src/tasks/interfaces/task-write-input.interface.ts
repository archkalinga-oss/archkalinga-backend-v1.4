import type { TaskRecordInput } from './task-record-input.js';

export interface ITaskWriteInput {
  projectId: string;
  actorUserId: string;
  input: TaskRecordInput;
  assigneeUserIds: readonly string[];
}
