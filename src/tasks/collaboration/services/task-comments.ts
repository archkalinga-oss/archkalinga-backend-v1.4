import {
  publicTaskCommentFields,
  taskCommentResponseRelations,
} from "../../queries/public-task-comment-fields.js";
import { findTaskByPublicId } from "../../queries/task-entities.js";
import { User } from "../../../users/entities/user.entity.js";
import { Project } from "../../../projects/entities/project.entity.js";
import { IsNull, type EntityManager } from "typeorm";
import { TaskComment } from "../../entities/task-comment.entity.js";
import { requireTaskAccess } from "../../queries/access.js";
import {
  assertRevision,
  findSavedRequestResult,
  saveRequestResult,
} from "../../../request-retries/saved-request-results.js";
import {
  DomainError,
  requireFound,
} from "../../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../../activity/record-activity.js";
import type {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
  CollaborationPageDto,
} from "../dtos/collaboration.dto.js";

export async function addTaskComment(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: AddTaskCommentDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    taskId,
    scope: "TASK" as const,
    operationName: "COMMENT_CREATE",
    idempotencyKey: input.idempotencyKey,
  };
  const previous = await findSavedRequestResult(manager, scope, input);
  if (previous !== undefined) {
    if (
      typeof previous !== "object" ||
      previous === null ||
      !("id" in previous) ||
      typeof previous.id !== "string"
    )
      throw new Error("INVALID_SAVED_REQUEST_RESULT");
    const current = await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: {
        id: previous.id,
        project: { id: projectId },
        task: { id: taskId },
        deletedAt: IsNull(),
      },
    });
    return {
      id: previous.id,
      replayed: true,
      receipt: { id: previous.id },
      current: current ? publicTaskCommentFields(current) : null,
    };
  }
  if (input.parentCommentId)
    requireFound(
      await manager.findOne(TaskComment, {
        ...taskCommentResponseRelations,
        where: {
          id: input.parentCommentId,
          project: { id: projectId },
          task: { id: taskId },
          deletedAt: IsNull(),
        },
      }),
    );
  const inserted = await manager.save(
    TaskComment,
    manager.create(TaskComment, {
      project: {
        pkid: requireFound(
          await manager.findOne(Project, {
            select: { id: true, pkid: true },
            where: { id: projectId },
          }),
        ).pkid,
      },
      task: {
        pkid: requireFound(await findTaskByPublicId(manager, projectId, taskId))
          .pkid,
      },
      author: {
        pkid: requireFound(
          await manager.findOne(User, {
            select: { id: true, pkid: true },
            where: { id: userId },
          }),
        ).pkid,
      },
      body: input.body,
      parentComment:
        input.parentCommentId == null
          ? null
          : {
              pkid: requireFound(
                await manager.findOne(TaskComment, {
                  ...taskCommentResponseRelations,
                  where: {
                    id: input.parentCommentId,
                    project: { id: projectId },
                  },
                }),
              ).pkid,
            },
    }),
  );
  const comment = requireFound(
    await manager.findOne(TaskComment, {
      ...taskCommentResponseRelations,
      where: { id: inserted.id },
    }),
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: "COMMENT_CREATED",
    resourceType: "COMMENT",
    resourceId: comment.id,
  });
  await saveRequestResult(manager, scope, input, { id: comment.id });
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
  input: UpdateTaskCommentDto,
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
  if (comment.author!.id !== userId && !(input.deleted && access.canManage))
    throw new DomainError("COMMENT_AUTHOR_REQUIRED", 403);
  assertRevision(comment.revision, input.expectedRevision);
  await manager.update(
    TaskComment,
    { id },
    {
      body: input.body,
      deletedAt: input.deleted ? new Date() : undefined,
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
    eventType: input.deleted ? "COMMENT_DELETED" : "COMMENT_EDITED",
    resourceType: "COMMENT",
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
  input: CollaborationPageDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const comments = await manager.find(TaskComment, {
    ...taskCommentResponseRelations,
    where: {
      project: { id: projectId },
      task: { id: taskId },
      deletedAt: IsNull(),
    },
    order: { createdAt: "ASC", id: "ASC" },
    skip: input.offset,
    take: input.limit,
  });
  return comments.map(publicTaskCommentFields);
}
