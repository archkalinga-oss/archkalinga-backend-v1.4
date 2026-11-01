import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { withTaskActorTransaction } from '../../helpers/transactions/with-task-actor-transaction.js';
import type { TaskCommentsOperations } from '../../interfaces/providers/task-comments.js';
import { TASK_COMMENTS } from '../../providers/comments/task-comments.provider.js';

import type {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
} from '../../dtos/comments/task-comment.dto.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

@Injectable()
export class TaskCommentsService {
  constructor(
    private readonly db: Database,
    @Inject(TASK_COMMENTS)
    private readonly taskComments: TaskCommentsOperations,
  ) {}

  listTaskComments(
    projectId: string,
    taskId: string,
    userId: string,
    input: TaskPageDto,
  ) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskComments.listTaskComments(
        manager,
        projectId,
        taskId,
        userId,
        input,
      ),
    );
  }

  addTaskComment(
    projectId: string,
    taskId: string,
    userId: string,
    input: AddTaskCommentDto,
  ) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskComments.addTaskComment(
        manager,
        projectId,
        taskId,
        userId,
        input,
      ),
    );
  }

  editTaskComment(
    projectId: string,
    taskId: string,
    id: string,
    userId: string,
    input: UpdateTaskCommentDto,
  ) {
    return withTaskActorTransaction(this.db, projectId, userId, (manager) =>
      this.taskComments.updateTaskComment(
        manager,
        projectId,
        taskId,
        id,
        userId,
        input,
      ),
    );
  }
}
