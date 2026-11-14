import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import {
  defineDocument,
  deleteDocument,
  reviseDocument,
} from '../../../documents/services/document-definitions.js';
import {
  appendAttachment,
  attachmentAccess,
} from '../../../documents/services/document-files.js';
import type {
  EditTaskDocumentDto,
  EditTaskStarterDocumentDto,
} from '../../dtos/tasks/edit-task-submission.dto.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import type { ITaskDocumentEditContext } from '../../interfaces/task-document-edit-context.interface.js';

type TaskDocumentEditInput = EditTaskDocumentDto | EditTaskStarterDocumentDto;

export function replaceStarterDocuments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  documentDtos: EditTaskStarterDocumentDto[],
  stagedFiles: IStagedTaskFile[],
) {
  return replaceDocuments(
    manager,
    { projectId, taskId, userId, target: { kind: 'STARTER' } },
    documentDtos,
    stagedFiles,
  );
}

export function replaceChecklistDeliverables(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  documentDtos: EditTaskDocumentDto[],
  stagedFiles: IStagedTaskFile[],
  checklistItemId: string,
) {
  return replaceDocuments(
    manager,
    {
      projectId,
      taskId,
      userId,
      target: { kind: 'DELIVERABLE', checklistItemId },
    },
    documentDtos,
    stagedFiles,
  );
}

async function replaceDocuments(
  manager: EntityManager,
  documentEditContext: ITaskDocumentEditContext,
  documentDtos: TaskDocumentEditInput[],
  stagedFiles: IStagedTaskFile[],
): Promise<void> {
  const existingDocumentEntities = await loadDocumentDefinitions(
    manager,
    documentEditContext,
  );
  const selectedDocumentIds = documentDtos.flatMap((documentDto) =>
    documentDto.id ? [documentDto.id] : [],
  );
  if (new Set(selectedDocumentIds).size !== selectedDocumentIds.length)
    throw new DomainError('DUPLICATE_DOCUMENT', 400);
  await removeUnselectedDocuments(
    manager,
    documentEditContext,
    existingDocumentEntities,
    new Set(selectedDocumentIds),
  );
  const documentEntityById = new Map(
    existingDocumentEntities.map((documentEntity) => [
      documentEntity.id,
      documentEntity,
    ]),
  );
  for (const documentDto of documentDtos) {
    const documentId = await saveDocumentDefinition(
      manager,
      documentEditContext,
      documentEntityById,
      documentDto,
    );
    await attachRequestedFile(
      manager,
      documentEditContext,
      documentId,
      documentDto,
      stagedFiles,
    );
  }
}

function loadDocumentDefinitions(
  manager: EntityManager,
  documentEditContext: ITaskDocumentEditContext,
) {
  const { projectId, taskId, target } = documentEditContext;
  return manager.find(TaskDocument, {
    where: {
      project: { id: projectId },
      task: { id: taskId },
      kind: target.kind,
      ...(target.kind === 'DELIVERABLE'
        ? { checklistEntry: { id: target.checklistItemId } }
        : {}),
    },
    relations: { currentRevision: true },
    select: {
      currentRevision: { id: true, pkid: true, name: true, description: true },
    },
  });
}

async function removeUnselectedDocuments(
  manager: EntityManager,
  documentEditContext: ITaskDocumentEditContext,
  existingDocumentEntities: TaskDocument[],
  selectedIds: ReadonlySet<string>,
) {
  for (const documentEntity of existingDocumentEntities)
    if (!documentEntity.deletedAt && !selectedIds.has(documentEntity.id))
      await deleteDocument(
        manager,
        documentEditContext.projectId,
        documentEntity.id,
        documentEditContext.userId,
        documentEntity.revision,
      );
}

async function saveDocumentDefinition(
  manager: EntityManager,
  documentEditContext: ITaskDocumentEditContext,
  documentEntityById: ReadonlyMap<string, TaskDocument>,
  documentDto: TaskDocumentEditInput,
): Promise<string> {
  const { projectId, taskId, userId, target } = documentEditContext;
  if (!documentDto.id) {
    if (documentDto.name === undefined)
      throw new DomainError('DOCUMENT_NAME_REQUIRED', 400);
    const documentEntity = await defineDocument(
      manager,
      projectId,
      taskId,
      userId,
      {
        name: documentDto.name,
        description: documentDto.description ?? '',
        kind: target.kind,
        checklistItemId:
          target.kind === 'DELIVERABLE' ? target.checklistItemId : undefined,
      },
    );
    return documentEntity.id;
  }
  const documentEntity = documentEntityById.get(documentDto.id);
  if (!documentEntity || documentEntity.deletedAt)
    throw new DomainError('INVALID_DOCUMENT_OWNER', 400);
  assertRevision(
    documentEntity.revision,
    requireFound(documentDto.expectedRevision),
  );
  const current = requireFound(documentEntity.currentRevision);
  if (
    (documentDto.name !== undefined && documentDto.name !== current.name) ||
    (documentDto.description !== undefined &&
      documentDto.description !== current.description)
  )
    await reviseDocument(manager, projectId, documentEntity.id, userId, {
      name: documentDto.name ?? current.name,
      description: documentDto.description ?? current.description,
      expectedRevision: requireFound(documentDto.expectedRevision),
    });
  return documentEntity.id;
}

async function attachRequestedFile(
  manager: EntityManager,
  documentEditContext: ITaskDocumentEditContext,
  documentId: string,
  documentDto: TaskDocumentEditInput,
  stagedFiles: IStagedTaskFile[],
) {
  if (!('mode' in documentDto) || documentDto.mode === undefined) {
    if (!documentDto.id && documentEditContext.target.kind === 'STARTER')
      throw new DomainError('INVALID_DOCUMENT_SOURCE', 400);
    return;
  }
  const { projectId, userId } = documentEditContext;
  if (documentDto.mode === 'UPLOAD') {
    const file = requireFound(
      stagedFiles.find((file) => file.fileKey === documentDto.fileKey),
    );
    await appendAttachment(manager, projectId, documentId, userId, {
      storageKey: file.storageKey,
      fileName: file.name,
      contentType: file.contentType,
      byteSize: String(file.byteSize),
      sha256: file.sha256,
    });
    return;
  }
  const source = await attachmentAccess(
    manager,
    projectId,
    requireFound(documentDto.sourceAttachmentId),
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
