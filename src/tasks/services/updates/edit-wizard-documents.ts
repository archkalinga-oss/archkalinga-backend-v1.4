import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import {
  defineDocument,
  reviseDocument,
  deleteDocument,
} from '../../../documents/services/document-definitions.js';
import {
  appendAttachment,
  attachmentAccess,
} from '../../../documents/services/document-files.js';
import type {
  EditTaskDocumentDto,
  EditTaskStarterDocumentDto,
} from '../../dtos/updates/edit-task-submission.dto.js';
import type { UploadedTaskFile } from '../../interfaces/uploaded-task-file.js';

export async function editWizardDocuments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  definitions: (EditTaskDocumentDto | EditTaskStarterDocumentDto)[],
  uploads: UploadedTaskFile[],
  checklistItemId?: string,
): Promise<void> {
  const existing = await manager.find(TaskDocument, {
    where: {
      project: { id: projectId },
      task: { id: taskId },
      kind: checklistItemId ? 'DELIVERABLE' : 'STARTER',
      ...(checklistItemId ? { checklistEntry: { id: checklistItemId } } : {}),
    },
    relations: { currentRevision: true },
    select: {
      currentRevision: { id: true, pkid: true, name: true, description: true },
    },
  });
  const ids = definitions.flatMap((definition) =>
    definition.id ? [definition.id] : [],
  );
  if (new Set(ids).size !== ids.length)
    throw new DomainError('DUPLICATE_DOCUMENT', 400);
  for (const document of existing)
    if (!document.deletedAt && !ids.includes(document.id))
      await deleteDocument(
        manager,
        projectId,
        document.id,
        userId,
        document.revision,
      );
  for (const definition of definitions) {
    let documentId: string;
    if (definition.id) {
      if (!existing.some((row) => row.id === definition.id && !row.deletedAt))
        throw new DomainError('INVALID_DOCUMENT_OWNER', 400);
      const row = requireFound(
        existing.find((row) => row.id === definition.id),
      );
      assertRevision(row.revision, requireFound(definition.expectedRevision));
      const current = requireFound(row.currentRevision);
      if (
        (definition.name !== undefined && definition.name !== current.name) ||
        (definition.description !== undefined &&
          definition.description !== current.description)
      )
        await reviseDocument(manager, projectId, definition.id, userId, {
          name: definition.name ?? current.name,
          description: definition.description ?? current.description,
          expectedRevision: requireFound(definition.expectedRevision),
        });
      documentId = definition.id;
    } else {
      if (definition.name === undefined)
        throw new DomainError('DOCUMENT_NAME_REQUIRED', 400);
      documentId = (
        await defineDocument(manager, projectId, taskId, userId, {
          name: definition.name,
          description: definition.description ?? '',
          kind: checklistItemId ? 'DELIVERABLE' : 'STARTER',
          checklistItemId,
        })
      ).id;
    }
    if (!('mode' in definition) || definition.mode === undefined) {
      if (!definition.id && !checklistItemId)
        throw new DomainError('INVALID_DOCUMENT_SOURCE', 400);
      continue;
    }
    if (definition.mode === 'UPLOAD') {
      const file = requireFound(
        uploads.find((file) => file.fileKey === definition.fileKey),
      );
      await appendAttachment(manager, projectId, documentId, userId, {
        storageKey: file.storageKey,
        fileName: file.name,
        contentType: file.contentType,
        byteSize: String(file.byteSize),
        sha256: file.sha256,
      });
    } else {
      const source = await attachmentAccess(
        manager,
        projectId,
        requireFound(definition.sourceAttachmentId),
        userId,
      );
      await appendAttachment(manager, projectId, documentId, userId, {
        storageKey: source.storageKey,
        fileName: source.fileName,
        contentType: source.contentType,
        byteSize: source.byteSize,
        sha256: source.sha256,
        sourceAttachmentId: source.id,
      });
    }
  }
}
