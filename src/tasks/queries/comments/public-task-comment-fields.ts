import type { TaskComment } from '../../entities/task-comment.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicTaskCommentFields(row: TaskComment) {
  return {
    id: row.id,
    body: row.body,
    deletedAt: row.deletedAt,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    authorUserId: requireFound(row.author).id,
    taskId: requireFound(row.task).id,
    parentCommentId: row.parentComment?.id ?? null,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const taskCommentResponseRelations = {
  relations: { project: true, author: true, task: true, parentComment: true },
  select: {
    project: { id: true, pkid: true },
    author: { id: true, pkid: true },
    task: { id: true, pkid: true },
    parentComment: { id: true, pkid: true },
  },
} as const;
