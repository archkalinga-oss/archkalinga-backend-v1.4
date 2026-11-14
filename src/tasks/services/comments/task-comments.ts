import { IsNull, type EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import type {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
} from '../../dtos/comments/task-comment.dto.js';
import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';
import { TaskComment } from '../../entities/task-comment.entity.js';
import { readSavedRequestId } from '../../helpers/shared/read-saved-request-id.js';
import {
  publicTaskCommentFields,
  taskCommentResponseRelations,
} from '../../queries/comments/public-task-comment-fields.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { createTaskCommentRecord } from './task-comment-records.js';

export async function addTaskComment(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  addTaskCommentDto: AddTaskCommentDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    taskId,
    scope: 'TASK' as const,
    operationName: 'COMMENT_CREATE',
    idempotencyKey: addTaskCommentDto.idempotencyKey,
  };
  const previous = await findSavedRequestResult(
    manager,
    scope,
    addTaskCommentDto,
  );
  if (previous !== undefined) {
    const savedId = readSavedRequestId(
      previous,
      'id',
      'INVALID_SAVED_REQUEST_RESULT',
    );
    const current = await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: {
        id: savedId,
        project: { id: projectId },
        task: { id: taskId },
        deletedAt: IsNull(),
      },
    });
    return {
      id: savedId,
      replayed: true,
      receipt: { id: savedId },
      current: current ? publicTaskCommentFields(current) : null,
    };
  }
  const parentComment = addTaskCommentDto.parentCommentId
    ? requireFound(
        await manager.findOne(TaskComment, {
          ...taskCommentResponseRelations,
          where: {
            id: addTaskCommentDto.parentCommentId,
            project: { id: projectId },
            task: { id: taskId },
            deletedAt: IsNull(),
          },
        }),
      )
    : null;
  const comment = await createTaskCommentRecord(
    manager,
    projectId,
    taskId,
    userId,
    addTaskCommentDto,
    parentComment,
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'COMMENT_CREATED',
    resourceType: 'COMMENT',
    resourceId: comment.id,
  });
  await saveRequestResult(manager, scope, addTaskCommentDto, {
    id: comment.id,
  });
  return {
    ...publicTaskCommentFields(comment),
    replayed: false,
    receipt: { id: comment.id },
    current: publicTaskCommentFields(comment),
  };
}

export async function updateTaskComment(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  id: string,
  userId: string,
  updateTaskCommentDto: UpdateTaskCommentDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  const comment = requireFound(
    await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: {
        id,
        project: { id: projectId },
        task: { id: taskId },
        deletedAt: IsNull(),
      },
    }),
  );
  if (
    comment.author!.id !== userId &&
    !(updateTaskCommentDto.deleted && access.canManage)
  )
    throw new DomainError('COMMENT_AUTHOR_REQUIRED', 403);
  assertRevision(comment.revision, updateTaskCommentDto.expectedRevision);
  await manager.update(
    TaskComment,
    { id },
    {
      body: updateTaskCommentDto.body,
      deletedAt: updateTaskCommentDto.deleted ? new Date() : undefined,
      revision: comment.revision + 1,
      updatedAt: new Date(),
    },
  );
  const result = requireFound(
    await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: { id },
    }),
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: updateTaskCommentDto.deleted
      ? 'COMMENT_DELETED'
      : 'COMMENT_EDITED',
    resourceType: 'COMMENT',
    resourceId: id,
    before: { body: comment.body },
    after: { body: result.body },
  });
  return publicTaskCommentFields(result);
}

export async function listTaskComments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  taskPageDto: TaskPageDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const comments = await manager.find(TaskComment, {
    ...taskCommentResponseRelations,
    where: {
      project: { id: projectId },
      task: { id: taskId },
      deletedAt: IsNull(),
    },
    order: { createdAt: 'ASC', id: 'ASC' },
    skip: taskPageDto.offset,
    take: taskPageDto.limit,
  });
  return comments.map(publicTaskCommentFields);
}
