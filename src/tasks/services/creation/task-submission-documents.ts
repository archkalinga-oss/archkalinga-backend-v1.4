import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { documentAccess } from '../../../documents/queries/document-access.js';
import { defineDocument } from '../../../documents/services/document-definitions.js';
import {
  appendAttachment,
  attachmentAccess,
} from '../../../documents/services/document-files.js';
import type { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import type { UploadedTaskFile } from '../../interfaces/uploaded-task-file.js';

export async function validateSourceReferences(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskSubmissionDto,
): Promise<void> {
  for (const definition of input.starterDocuments) {
    if (definition.mode !== 'FROM_DELIVERABLE') continue;
    const attachment = await attachmentAccess(
      manager,
      projectId,
      requireFound(definition.sourceAttachmentId),
      userId,
    );
    const source = await documentAccess(
      manager,
      projectId,
      attachment.document!.id,
      userId,
    );
    if (source.document.kind !== 'DELIVERABLE')
      throw new DomainError('SOURCE_DELIVERABLE_REQUIRED', 400);
    if (
      (definition.sourceDocumentId &&
        definition.sourceDocumentId !== source.document.id) ||
      (definition.sourceTaskId && definition.sourceTaskId !== source.task.id)
    )
      throw new DomainError('SOURCE_OWNER_MISMATCH', 400);
  }
}

export async function createSubmissionDocuments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: TaskSubmissionDto,
  entryIds: Map<string, string>,
  uploads: UploadedTaskFile[],
): Promise<void> {
  for (const definition of input.starterDocuments) {
    const document = await defineDocument(manager, projectId, taskId, userId, {
      kind: 'STARTER',
      name: definition.name,
      description: definition.description,
    });
    if (definition.mode === 'UPLOAD') {
      const file = requireFound(
        uploads.find((file) => file.fileKey === definition.fileKey),
      );
      await appendAttachment(manager, projectId, document.id, userId, {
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
      await appendAttachment(manager, projectId, document.id, userId, {
        storageKey: source.storageKey,
        fileName: source.fileName,
        contentType: source.contentType,
        byteSize: source.byteSize,
        sha256: source.sha256,
        sourceAttachmentId: source.id,
      });
    }
  }
  for (const entry of input.checklists)
    for (const definition of entry.deliverables)
      await defineDocument(manager, projectId, taskId, userId, {
        ...definition,
        kind: 'DELIVERABLE',
        checklistItemId: requireFound(entryIds.get(entry.localId)),
      });
}
