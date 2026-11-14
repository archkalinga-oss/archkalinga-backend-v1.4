import { Injectable } from '@nestjs/common';
import { Storage } from '../../../common/storage/storage.js';
import { Database } from '../../../database/database.js';
import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import type { ITaskFormOperationContext } from '../../interfaces/task-form-operation-context.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';
import { buildTaskFormRetryPayload } from '../../rules/tasks/build-task-form-retry-payload.js';
import { validateTaskSubmission } from '../../rules/tasks/validate-task-submission.js';
import { completeTaskSubmission } from '../shared/complete-task-submission.js';
import { readTaskSubmissionLimits } from '../shared/read-task-submission-limits.js';
import {
  lockAndReplayTaskSubmission,
  preflightTaskSubmission,
} from '../shared/submission-transactions.js';
import {
  compensateSubmissionUploads,
  stageSubmissionUploads,
} from '../shared/submission-uploads.js';
import { persistTaskFormCreation } from './persist-task-form-creation.js';

@Injectable()
export class TaskCreationService {
  constructor(
    private readonly database: Database,
    private readonly storage: Storage,
  ) {}

  async createTask(
    projectId: string,
    actorUserId: string,
    createTaskDto: TaskSubmissionDto,
    uploadFiles: ITaskUploadFile[],
  ) {
    const uploadMetadata = validateTaskSubmission(
      createTaskDto,
      uploadFiles,
      readTaskSubmissionLimits(),
    );
    const retryPayload = buildTaskFormRetryPayload(
      createTaskDto,
      uploadMetadata,
    );
    const formOperationContext: ITaskFormOperationContext = {
      scope: {
        projectId,
        actorUserId,
        operationName: 'CREATE_TASK_SUBMISSION',
        scope: 'PROJECT',
        idempotencyKey: createTaskDto.idempotencyKey,
      },
      eventType: 'TASK_SUBMISSION_CREATED',
      taskSelections: createTaskDto.task,
      starterDocuments: createTaskDto.starterDocuments,
    };
    const preflightReplay = await this.database.transaction((manager) =>
      preflightTaskSubmission(manager, formOperationContext, retryPayload),
    );
    if (preflightReplay) return preflightReplay;
    const attemptedStorageKeys: string[] = [];
    try {
      const stagedFiles = await stageSubmissionUploads(
        this.storage,
        projectId,
        uploadFiles,
        uploadMetadata,
        attemptedStorageKeys,
      );
      const creationResult = await this.database.transaction(
        async (manager) => {
          const finalReplay = await lockAndReplayTaskSubmission(
            manager,
            formOperationContext,
            retryPayload,
          );
          if (finalReplay) return finalReplay;
          const persistenceChanges = await persistTaskFormCreation(
            manager,
            projectId,
            actorUserId,
            createTaskDto,
            stagedFiles,
          );
          return completeTaskSubmission(
            manager,
            formOperationContext,
            retryPayload,
            persistenceChanges,
          );
        },
      );
      if (creationResult.replayed)
        await compensateSubmissionUploads(
          this.database,
          this.storage,
          attemptedStorageKeys,
        );
      return creationResult;
    } catch (error) {
      await compensateSubmissionUploads(
        this.database,
        this.storage,
        attemptedStorageKeys,
      );
      throw error;
    }
  }
}
