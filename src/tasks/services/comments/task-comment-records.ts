import { type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type { AddTaskCommentDto } from '../../dtos/comments/task-comment.dto.js';
import { TaskComment } from '../../entities/task-comment.entity.js';
import { taskCommentResponseRelations } from '../../queries/comments/public-task-comment-fields.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';

export async function createTaskCommentRecord(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  addTaskCommentDto: AddTaskCommentDto,
  parentComment: TaskComment | null,
) {
  const project = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const author = requireFound(
    await manager.findOne(User, {
      select: { id: true, pkid: true },
      where: { id: userId },
    }),
  );
  const comment = new TaskComment();
  comment.project = project;
  comment.task = task;
  comment.author = author;
  comment.body = addTaskCommentDto.body;
  comment.parentComment = parentComment;
  const inserted = await manager.save(comment);
  return requireFound(
    await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: { id: inserted.id },
    }),
  );
}
