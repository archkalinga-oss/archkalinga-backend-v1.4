import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { requestMessageResponse } from '../queries/request-message-response.js';
import { changeRequestThreadMessageRead } from '../queries/relation-reads.js';
import { changeRequestMessageAttachmentRead } from '../queries/relation-reads.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import { IsNull, type EntityManager } from 'typeorm';
import { ChangeRequestThreadMessage } from '../entities/change-request-thread-message.entity.js';
import { ChangeRequestMessageAttachment } from '../entities/change-request-message-attachment.entity.js';
import { getChangeRequestAccess } from '../queries/access.js';
import { isFinalRequestStatus } from '../workflows/change-request.workflow.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../common/request-deduplication/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import type {
  AddRequestMessageDto,
  EditRequestMessageDto,
} from '../dtos/change-request.dto.js';
import type { MessageFile } from '../interfaces/message-file.js';

export async function addChangeRequestMessage(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  userId: string,
  input: AddRequestMessageDto,
  file?: MessageFile,
) {
  const access = await getChangeRequestAccess(
    manager,
    projectId,
    requestId,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CHANGE_REQUEST_MESSAGE',
    scope: 'TASK' as const,
    taskId: access.task.id,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = {
    requestId,
    ...input,
    file: file
      ? {
          fileName: file.fileName,
          contentType: file.contentType,
          byteSize: file.byteSize,
          sha256: file.sha256,
        }
      : undefined,
  };
  const previous = await findSavedRequestResult(manager, scope, payload);
  if (previous !== undefined) return { result: previous, replayed: true };
  assertRevision(access.request.revision, input.expectedRevision);
  if (isFinalRequestStatus(access.request.status))
    throw new DomainError('REOPEN_REQUEST_FIRST');
  if (!input.body.trim() && !file)
    throw new DomainError('MESSAGE_CONTENT_REQUIRED', 400);
  const message = await manager.save(
    ChangeRequestThreadMessage,
    manager.create(ChangeRequestThreadMessage, {
      project: { pkid: (await resolveProject(manager, projectId)).pkid },
      changeRequest: { pkid: access.request.pkid },
      author: { pkid: (await resolveUser(manager, userId)).pkid },
      body: input.body || null,
    }),
  );
  const attachment = file
    ? await manager.save(
        ChangeRequestMessageAttachment,
        manager.create(ChangeRequestMessageAttachment, {
          ...file,
          byteSize: String(file.byteSize),
          project: { pkid: (await resolveProject(manager, projectId)).pkid },
          message: { pkid: message.pkid },
          uploadedBy: { pkid: (await resolveUser(manager, userId)).pkid },
        }),
      )
    : undefined;
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    workspaceId: access.project.workspaceId,
    taskId: access.task.id,
    eventType: 'CHANGE_REQUEST_MESSAGE_ADDED',
    resourceType: 'CHANGE_REQUEST',
    resourceId: requestId,
    after: {
      messageId: message.id,
      body: input.body,
      attachmentId: attachment?.id,
    },
  });
  const result = {
    messageId: message.id,
    attachmentId: attachment?.id ?? null,
  };
  await saveRequestResult(manager, scope, payload, result);
  return { result, replayed: false };
}

export async function updateChangeRequestMessage(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  messageId: string,
  userId: string,
  input: EditRequestMessageDto,
) {
  const access = await getChangeRequestAccess(
    manager,
    projectId,
    requestId,
    userId,
  );
  const before = requireFound(
    await manager.findOne(ChangeRequestThreadMessage, {
      ...changeRequestThreadMessageRead,
      where: {
        id: messageId,
        changeRequest: { id: requestId },
        project: { id: projectId },
      },
    }),
  );
  if (requireFound(before.author).id !== userId)
    throw new DomainError('MESSAGE_AUTHOR_REQUIRED', 403);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'EDIT_REQUEST_MESSAGE',
    scope: 'TASK' as const,
    taskId: access.task.id,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = { requestId, messageId, ...input };
  const previous = await findSavedRequestResult(manager, scope, payload);
  if (previous !== undefined) return previous;
  if (before.deletedAt) throw new DomainError('MESSAGE_DELETED', 410);
  assertRevision(before.revision, input.expectedRevision);
  await manager.update(
    ChangeRequestThreadMessage,
    { id: messageId },
    {
      body: input.body ?? before.body,
      deletedAt: input.body === null ? new Date() : null,
      revision: before.revision + 1,
      updatedAt: new Date(),
    },
  );
  if (input.body === null)
    await manager.update(
      ChangeRequestMessageAttachment,
      { message: { pkid: before.pkid }, tombstonedAt: IsNull() },
      { tombstonedAt: new Date() },
    );
  const after = requireFound(
    await manager.findOne(ChangeRequestThreadMessage, {
      ...changeRequestThreadMessageRead,
      where: { id: messageId },
    }),
  );
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    workspaceId: access.project.workspaceId,
    taskId: access.task.id,
    eventType:
      input.body === null
        ? 'CHANGE_REQUEST_MESSAGE_DELETED'
        : 'CHANGE_REQUEST_MESSAGE_EDITED',
    resourceType: 'CHANGE_REQUEST_MESSAGE',
    resourceId: messageId,
    before: requestMessageResponse(before),
    after: requestMessageResponse(after),
  });
  const result = { messageId, revision: after.revision };
  await saveRequestResult(manager, scope, payload, result);
  return result;
}

export async function requestAttachmentAccess(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const attachment = requireFound(
    await manager.findOne(ChangeRequestMessageAttachment, {
      ...changeRequestMessageAttachmentRead,
      where: { id, project: { id: projectId } },
    }),
  );
  const message = requireFound(
    await manager.findOne(ChangeRequestThreadMessage, {
      ...changeRequestThreadMessageRead,
      where: {
        id: requireFound(attachment.message).id,
        project: { id: projectId },
      },
    }),
  );
  await getChangeRequestAccess(
    manager,
    projectId,
    requireFound(message.changeRequest).id,
    userId,
  );
  if (attachment.tombstonedAt || message.deletedAt)
    throw new DomainError('ATTACHMENT_UNAVAILABLE', 410);
  return attachment;
}
