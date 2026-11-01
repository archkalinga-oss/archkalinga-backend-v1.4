import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { Database } from '../../database/database.js';
import { Storage } from '../../common/storage/storage.js';
import { compensateUpload } from '../../common/storage/compensate-upload.js';
import { getChangeRequestAccess } from '../queries/access.js';
import {
  addChangeRequestMessage,
  requestAttachmentAccess,
} from './request-messages.js';
import { ChangeRequestsService } from './change-requests.service.js';
import { DomainError } from '../../common/errors/domain-error.js';
import type { AddRequestMessageDto } from '../dtos/change-request.dto.js';
import type { UploadedDocument } from '../../documents/interfaces/uploaded-document.js';

@Injectable()
export class ChangeRequestFilesService {
  constructor(
    private readonly db: Database,
    private readonly storage: Storage,
    private readonly requests: ChangeRequestsService,
  ) {}

  async upload(
    projectId: string,
    id: string,
    userId: string,
    input: AddRequestMessageDto,
    file: UploadedDocument,
  ) {
    if (!file.bytes.length || file.bytes.length > 10 * 1024 * 1024)
      throw new DomainError('FILE_SIZE_LIMIT', 413);
    await this.requests.transaction(projectId, [userId], (manager) =>
      getChangeRequestAccess(manager, projectId, id, userId),
    );
    const storageKey = `${projectId}/change-requests/${randomUUID()}`;
    let committed = false;
    try {
      await this.storage.put(storageKey, file.bytes, file.contentType);
      const outcome = await this.requests.transaction(
        projectId,
        [userId],
        async (manager) => {
          await manager.query(
            'select pg_advisory_xact_lock(hashtextextended($1,0))',
            [`storage:${storageKey}`],
          );
          return addChangeRequestMessage(
            manager,
            projectId,
            id,
            userId,
            input,
            {
              storageKey,
              fileName: file.name,
              contentType: file.contentType,
              byteSize: file.bytes.length,
              sha256: createHash('sha256').update(file.bytes).digest('hex'),
            },
          );
        },
      );
      committed = !outcome.replayed;
      if (outcome.replayed)
        await compensateUpload(this.db, this.storage, storageKey);
      return outcome.result;
    } catch (error) {
      if (!committed) await compensateUpload(this.db, this.storage, storageKey);
      throw error;
    }
  }

  async content(projectId: string, id: string, userId: string) {
    const attachment = await this.requests.transaction(
      projectId,
      [userId],
      (manager) => requestAttachmentAccess(manager, projectId, id, userId),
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
