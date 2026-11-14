import type { ITaskPersistenceInput } from './task-persistence-input.interface.js';

export interface ITaskWriteCommand {
  projectId: string;
  actorUserId: string;
  input: ITaskPersistenceInput;
  assigneeUserIds: readonly string[];
}
