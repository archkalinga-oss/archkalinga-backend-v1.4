import { createHash, randomUUID } from 'node:crypto';
import { DomainError } from '../../common/errors/domain-error.js';
import { Database } from '../../database/database.js';
import { lockProject } from '../../database/query.js';
import { Storage } from '../../common/storage/storage.js';
import { compensateUpload } from '../../common/storage/compensate-upload.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../common/request-deduplication/saved-request-results.js';
import { lockDocumentActor } from '../queries/document-access.js';
import type { UploadedDocument } from '../interfaces/uploaded-document.js';
import { documentRequestScope } from './document-request-scope.js';
import { appendAttachment, requireDocumentUpload } from './document-files.js';

export async function uploadDocument(
  db: Database,
  storage: Storage,
  projectId: string,
  id: string,
  userId: string,
  file: UploadedDocument,
  idempotencyKey: string,
) {
  if (file.bytes.length > 10 * 1024 * 1024)
    throw new DomainError('FILE_TOO_LARGE', 413);
  if (file.bytes.length === 0) throw new DomainError('EMPTY_FILE', 400);
  const payload = {
    documentId: id,
    sha256: createHash('sha256').update(file.bytes).digest('hex'),
    fileName: file.name,
    contentType: file.contentType,
    byteSize: file.bytes.length,
  };
  const scope = documentRequestScope(
    projectId,
    userId,
    'UPLOAD_DOCUMENT',
    idempotencyKey,
  );
  const replay = await db.transaction(async (manager) => {
    await lockDocumentActor(manager, userId);
    await lockProject(manager, projectId);
    await requireDocumentUpload(manager, projectId, id, userId);
    return findSavedRequestResult(manager, scope, payload);
  });
  if (replay !== undefined) return replay;
  const storageKey = `${projectId}/${randomUUID()}`;
  try {
    await storage.put(storageKey, file.bytes, file.contentType);
    const result = await db.transaction(async (manager) => {
      await lockDocumentActor(manager, userId);
      await lockProject(manager, projectId);
      await requireDocumentUpload(manager, projectId, id, userId);
      const saved = await findSavedRequestResult(manager, scope, payload);
      if (saved !== undefined) return saved;
      const attachment = await appendAttachment(
        manager,
        projectId,
        id,
        userId,
        {
          storageKey,
          fileName: file.name,
          contentType: file.contentType,
          byteSize: String(file.bytes.length),
          sha256: payload.sha256,
        },
      );
      const response = {
        id: attachment.id,
        version: attachment.versionNumber,
        fileName: attachment.fileName,
      };
      await saveRequestResult(manager, scope, payload, response);
      return response;
    });
    // A concurrent identical request may have won; remove only our unreferenced staging object.
    await compensateUpload(db, storage, storageKey);
    return result;
  } catch (error) {
    await compensateUpload(db, storage, storageKey);
    throw error;
  }
}
