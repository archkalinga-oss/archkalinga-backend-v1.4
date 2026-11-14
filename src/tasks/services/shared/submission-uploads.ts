import { randomUUID } from 'node:crypto';
import { requireFound } from '../../../common/errors/domain-error.js';
import { compensateUpload } from '../../../common/storage/compensate-upload.js';
import { Storage } from '../../../common/storage/storage.js';
import { Database } from '../../../database/database.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';

export async function stageSubmissionUploads(
  storage: Storage,
  projectId: string,
  uploadFiles: ITaskUploadFile[],
  uploadMetadata: Omit<IStagedTaskFile, 'storageKey'>[],
  attemptedStorageKeys: string[],
): Promise<IStagedTaskFile[]> {
  const stagedFiles: IStagedTaskFile[] = [];
  for (const file of uploadFiles) {
    const storageKey = `${projectId}/task-submissions/${randomUUID()}`;
    attemptedStorageKeys.push(storageKey);
    await storage.put(storageKey, file.bytes, file.contentType);
    stagedFiles.push({
      ...requireFound(
        uploadMetadata.find((meta) => meta.fileKey === file.fileKey),
      ),
      storageKey,
    });
  }
  return stagedFiles;
}

export async function compensateSubmissionUploads(
  database: Database,
  storage: Storage,
  attemptedStorageKeys: string[],
) {
  for (const key of attemptedStorageKeys)
    await compensateUpload(database, storage, key);
}
