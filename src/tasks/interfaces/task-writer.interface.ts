import { EntityManager } from 'typeorm';
import { Task } from '../entities/task.entity.ts';
import { ITaskWriteInput } from './task-write-input.interface.ts';

export interface ITaskWrite {
  createTask(manager: EntityManager, input: ITaskWriteInput): Promise<Task>;
}
