import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { withTaskActorTransaction } from '../shared/with-task-actor-transaction.js';
import {
  addTaskComment,
  listTaskComments,
  updateTaskComment,
} from './task-comments.js';

import type {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
} from '../../dtos/comments/task-comment.dto.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

@Injectable()
export class TaskCommentsService {
  constructor(private readonly database: Database) {}

  listTaskComments(
    projectId: string,
    taskId: string,
    userId: string,
    taskPageDto: TaskPageDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) =>
        listTaskComments(manager, projectId, taskId, userId, taskPageDto),
    );
  }

  addTaskComment(
    projectId: string,
    taskId: string,
    userId: string,
    addTaskCommentDto: AddTaskCommentDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) =>
        addTaskComment(manager, projectId, taskId, userId, addTaskCommentDto),
    );
  }

  editTaskComment(
    projectId: string,
    taskId: string,
    id: string,
    userId: string,
    updateTaskCommentDto: UpdateTaskCommentDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) =>
        updateTaskComment(
          manager,
          projectId,
          taskId,
          id,
          userId,
          updateTaskCommentDto,
        ),
    );
  }
}
