import { uploadDocument } from './document-uploads.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../common/request-deduplication/saved-request-results.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../tasks/queries/shared/access.js';
import { documentAccess } from '../queries/document-access.js';
import { documentRequestScope } from './document-request-scope.js';
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Database } from '../../database/database.js';
import { Storage } from '../../common/storage/storage.js';
import { lockProject } from '../../database/query.js';
import { lockDocumentActor } from '../queries/document-access.js';
import {
  defineDocument,
  reviseDocument,
  deleteDocument,
} from './document-definitions.js';
import {
  attachmentAccess,
  pinOutputVersion,
  tombstoneAttachment,
} from './document-files.js';
import {
  documentHistory,
  listTaskDocuments,
} from '../queries/document-queries.js';
import { DomainError } from '../../common/errors/domain-error.js';
import type {
  DefineDocumentDto,
  ReviseDocumentDto,
  ReferenceDocumentDto,
  DocumentListDto,
  DocumentHistoryDto,
} from '../dtos/document.dto.js';
import type { UploadedDocument } from '../interfaces/uploaded-document.js';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly db: Database,
    private readonly storage: Storage,
  ) {}

  private transaction<T>(
    projectId: string,
    userId: string,
    operation: (manager: EntityManager) => Promise<T>,
  ) {
    return this.db.transaction(async (manager) => {
      await lockDocumentActor(manager, userId);
      await lockProject(manager, projectId);
      return operation(manager);
    });
  }

  define(
    projectId: string,
    taskId: string,
    userId: string,
    input: DefineDocumentDto,
  ) {
    return this.transaction(projectId, userId, async (manager) => {
      requireManager(
        await requireTaskAccess(manager, projectId, taskId, userId),
      );
      const scope = documentRequestScope(
        projectId,
        userId,
        'DEFINE_DOCUMENT',
        input.idempotencyKey,
      );
      const payload = { taskId, ...input };
      const saved = await findSavedRequestResult(manager, scope, payload);
      if (saved !== undefined) return saved;
      const result = await defineDocument(
        manager,
        projectId,
        taskId,
        userId,
        input,
      );
      await saveRequestResult(manager, scope, payload, result);
      return result;
    });
  }

  revise(
    projectId: string,
    id: string,
    userId: string,
    input: ReviseDocumentDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      reviseDocument(manager, projectId, id, userId, input),
    );
  }

  deleteDefinition(
    projectId: string,
    id: string,
    userId: string,
    revision: number,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      deleteDocument(manager, projectId, id, userId, revision),
    );
  }

  list(
    projectId: string,
    taskId: string,
    userId: string,
    input: DocumentListDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      listTaskDocuments(manager, projectId, taskId, userId, input),
    );
  }

  history(
    projectId: string,
    id: string,
    userId: string,
    input: DocumentHistoryDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      documentHistory(manager, projectId, id, userId, input),
    );
  }

  pinOutputVersion(
    projectId: string,
    id: string,
    userId: string,
    input: ReferenceDocumentDto,
  ) {
    return this.transaction(projectId, userId, async (manager) => {
      requireManager(await documentAccess(manager, projectId, id, userId));
      await attachmentAccess(
        manager,
        projectId,
        input.sourceAttachmentId,
        userId,
      );
      const scope = documentRequestScope(
        projectId,
        userId,
        'PIN_OUTPUT_VERSION',
        input.idempotencyKey,
      );
      const payload = { documentId: id, ...input };
      const saved = await findSavedRequestResult(manager, scope, payload);
      if (saved !== undefined) return saved;
      const result = await pinOutputVersion(
        manager,
        projectId,
        id,
        userId,
        input,
      );
      await saveRequestResult(manager, scope, payload, result);
      return result;
    });
  }

  tombstone(projectId: string, id: string, userId: string) {
    return this.transaction(projectId, userId, (manager) =>
      tombstoneAttachment(manager, projectId, id, userId),
    );
  }

  async upload(
    projectId: string,
    id: string,
    userId: string,
    file: UploadedDocument,
    idempotencyKey: string,
  ) {
    return uploadDocument(
      this.db,
      this.storage,
      projectId,
      id,
      userId,
      file,
      idempotencyKey,
    );
  }

  async content(projectId: string, id: string, userId: string) {
    const attachment = await this.transaction(projectId, userId, (manager) =>
      attachmentAccess(manager, projectId, id, userId),
    );
    try {
      const object = await this.storage.get(attachment.storageKey);
      if (!object.Body) throw new DomainError('ATTACHMENT_UNAVAILABLE', 410);
      return {
        attachment,
        body: Buffer.from(await object.Body.transformToByteArray()),
      };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError('ATTACHMENT_UNAVAILABLE', 410);
    }
  }
}
