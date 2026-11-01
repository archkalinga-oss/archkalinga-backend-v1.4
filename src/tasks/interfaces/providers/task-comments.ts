import type {
  addTaskComment,
  updateTaskComment,
  listTaskComments,
} from '../../services/comments/task-comments.js';

export interface TaskCommentsOperations {
  addTaskComment: typeof addTaskComment;
  updateTaskComment: typeof updateTaskComment;
  listTaskComments: typeof listTaskComments;
}
