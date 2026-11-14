import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { readTaskForm } from '../../queries/tasks/read-task-form.js';
import { withTaskActorTransaction } from '../shared/with-task-actor-transaction.js';

@Injectable()
export class TaskFormService {
  constructor(private readonly database: Database) {}

  getTaskForm(projectId: string, taskId: string, userId: string) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => readTaskForm(manager, projectId, taskId, userId),
    );
  }
}
