import type { TaskCommentsOperations } from '../../interfaces/providers/task-comments.js';
import type { ValueProvider } from '@nestjs/common';
import {
  addTaskComment,
  updateTaskComment,
  listTaskComments,
} from '../../services/comments/task-comments.js';

export const TASK_COMMENTS = Symbol('TASK_COMMENTS');

export const taskComments: TaskCommentsOperations = {
  addTaskComment,
  updateTaskComment,
  listTaskComments,
};

export const taskCommentsProvider: ValueProvider<typeof taskComments> = {
  provide: TASK_COMMENTS,
  useValue: taskComments,
};
