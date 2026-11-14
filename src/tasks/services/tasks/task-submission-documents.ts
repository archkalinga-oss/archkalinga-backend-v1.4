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
import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import type { ITaskDocumentSourceReference } from '../../interfaces/task-document-source-reference.interface.js';

export async function validateSourceReferences(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  sourceReferences: ITaskDocumentSourceReference[],
): Promise<void> {
  for (const documentDto of sourceReferences) {
    if (documentDto.mode !== 'FROM_DELIVERABLE') continue;
    const attachment = await attachmentAccess(
      manager,
      projectId,
      requireFound(documentDto.sourceAttachmentId),
      actorUserId,
    );
    const source = await documentAccess(
      manager,
      projectId,
      attachment.document!.id,
      actorUserId,
    );
    if (source.document.kind !== 'DELIVERABLE')
      throw new DomainError('SOURCE_DELIVERABLE_REQUIRED', 400);
    if (
      (documentDto.sourceDocumentId &&
        documentDto.sourceDocumentId !== source.document.id) ||
      (documentDto.sourceTaskId && documentDto.sourceTaskId !== source.task.id)
    )
      throw new DomainError('SOURCE_OWNER_MISMATCH', 400);
  }
}

export async function createSubmissionDocuments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  createTaskDto: TaskSubmissionDto,
  checklistIdByLocalId: Map<string, string>,
  stagedFiles: IStagedTaskFile[],
): Promise<void> {
  for (const documentDto of createTaskDto.starterDocuments) {
    const documentEntity = await defineDocument(
      manager,
      projectId,
      taskId,
      actorUserId,
      {
        kind: 'STARTER',
        name: documentDto.name,
        description: documentDto.description,
      },
    );
    if (documentDto.mode === 'UPLOAD') {
      const file = requireFound(
        stagedFiles.find((file) => file.fileKey === documentDto.fileKey),
      );
      await appendAttachment(
        manager,
        projectId,
        documentEntity.id,
        actorUserId,
        {
          storageKey: file.storageKey,
          fileName: file.name,
          contentType: file.contentType,
          byteSize: String(file.byteSize),
          sha256: file.sha256,
        },
      );
    } else {
      const source = await attachmentAccess(
        manager,
        projectId,
        requireFound(documentDto.sourceAttachmentId),
        actorUserId,
      );
      await appendAttachment(
        manager,
        projectId,
        documentEntity.id,
        actorUserId,
        {
          storageKey: source.storageKey,
          fileName: source.fileName,
          contentType: source.contentType,
          byteSize: source.byteSize,
          sha256: source.sha256,
          sourceAttachmentId: source.id,
        },
      );
    }
  }
  for (const entry of createTaskDto.checklists)
    for (const documentDto of entry.deliverables)
      await defineDocument(manager, projectId, taskId, actorUserId, {
        ...documentDto,
        kind: 'DELIVERABLE',
        checklistItemId: requireFound(checklistIdByLocalId.get(entry.localId)),
      });
}
