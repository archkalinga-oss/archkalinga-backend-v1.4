import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { taskDocumentAttachmentRead } from '../queries/relation-reads.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import type { EntityManager } from 'typeorm';
import { TaskDocumentAttachment } from '../entities/task-document-attachment.entity.js';
import {
  documentAccess,
  requireExecutableDocument,
} from '../queries/document-access.js';
import { requireManager } from '../../tasks/queries/shared/access.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';

import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import type { ReferenceDocumentDto } from '../dtos/document.dto.js';

export async function attachmentAccess(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const attachment = requireFound(
    await manager.findOne(TaskDocumentAttachment, {
      ...taskDocumentAttachmentRead,
      where: { id, project: { id: projectId } },
    }),
  );
  await documentAccess(
    manager,
    projectId,
    requireFound(attachment.document).id,
    userId,
  );
  if (attachment.tombstonedAt)
    throw new DomainError('ATTACHMENT_UNAVAILABLE', 410);
  return attachment;
}

export async function appendAttachment(
  manager: EntityManager,
  projectId: string,
  documentId: string,
  userId: string,
  file: Pick<
    TaskDocumentAttachment,
    'storageKey' | 'fileName' | 'contentType' | 'byteSize' | 'sha256'
  > & { sourceAttachmentId?: string },
) {
  await manager.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `storage:${file.storageKey}`,
  ]);
  const access = await documentAccess(manager, projectId, documentId, userId);
  if (
    access.document.kind === 'DELIVERABLE'
      ? !access.isAssignee
      : !access.canManage
  )
    throw new DomainError('DOCUMENT_UPLOAD_FORBIDDEN', 403);
  await requireExecutableDocument(manager, access.document);
  const latest = await manager.findOne(TaskDocumentAttachment, {
    ...taskDocumentAttachmentRead,

    where: { document: { id: documentId } },
    order: { versionNumber: 'DESC' },
  });
  const project = await resolveProject(manager, projectId);
  const user = await resolveUser(manager, userId);
  const { sourceAttachmentId, ...content } = file;
  const sourceAttachment = sourceAttachmentId
    ? requireFound(
        await manager.findOne(TaskDocumentAttachment, {
          ...taskDocumentAttachmentRead,
          where: { id: sourceAttachmentId, project: { pkid: project.pkid } },
        }),
      )
    : null;
  const attachment = await manager.save(
    TaskDocumentAttachment,
    manager.create(TaskDocumentAttachment, {
      ...content,
      project: { pkid: project.pkid },
      document: { pkid: access.document.pkid },
      uploadedBy: { pkid: user.pkid },
      sourceAttachment: sourceAttachment
        ? { pkid: sourceAttachment.pkid }
        : null,
      versionNumber: (latest?.versionNumber ?? 0) + 1,
    }),
  );
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    taskId: requireFound(access.document.task).id,
    resourceType: 'DOCUMENT_ATTACHMENT',
    resourceId: attachment.id,
    eventType: 'DOCUMENT_FILE_ADDED',
  });
  return manager.findOneOrFail(TaskDocumentAttachment, {
    ...taskDocumentAttachmentRead,
    where: { id: attachment.id },
  });
}

export async function pinOutputVersion(
  manager: EntityManager,
  projectId: string,
  documentId: string,
  userId: string,
  input: Omit<ReferenceDocumentDto, 'idempotencyKey'>,
) {
  const target = await documentAccess(manager, projectId, documentId, userId);
  assertRevision(target.document.revision, input.expectedRevision);
  if (target.document.kind !== 'STARTER')
    throw new DomainError('STARTER_REQUIRED');
  const source = await attachmentAccess(
    manager,
    projectId,
    input.sourceAttachmentId,
    userId,
  );
  const owner = await documentAccess(
    manager,
    projectId,
    requireFound(source.document).id,
    userId,
  );
  if (owner.document.kind !== 'DELIVERABLE')
    throw new DomainError('SOURCE_DELIVERABLE_REQUIRED', 400);
  const file = await appendAttachment(manager, projectId, documentId, userId, {
    storageKey: source.storageKey,
    fileName: source.fileName,
    contentType: source.contentType,
    byteSize: source.byteSize,
    sha256: source.sha256,
    sourceAttachmentId: source.id,
  });
  return { id: file.id, version: file.versionNumber };
}

export async function tombstoneAttachment(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const attachment = await attachmentAccess(manager, projectId, id, userId);
  await manager.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `storage:${attachment.storageKey}`,
  ]);
  const access = await documentAccess(
    manager,
    projectId,
    requireFound(attachment.document).id,
    userId,
  );
  requireManager(access);
  await manager.update(
    TaskDocumentAttachment,
    { id },
    { tombstonedAt: new Date() },
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: requireFound(access.document.task).id,
    resourceType: 'DOCUMENT_ATTACHMENT',
    resourceId: id,
    eventType: 'ATTACHMENT_TOMBSTONED',
  });
  return { id };
}

export async function requireDocumentUpload(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const access = await documentAccess(manager, projectId, id, userId);
  if (
    access.document.kind === 'DELIVERABLE'
      ? !access.isAssignee
      : !access.canManage
  )
    throw new DomainError('DOCUMENT_UPLOAD_FORBIDDEN', 403);
  return access;
}
