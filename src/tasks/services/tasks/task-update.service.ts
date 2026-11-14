import { Injectable } from '@nestjs/common';
import { Storage } from '../../../common/storage/storage.js';
import { Database } from '../../../database/database.js';
import type { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import type { ITaskFormOperationContext } from '../../interfaces/task-form-operation-context.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';
import { validateTaskSubmissionEdit } from '../../rules/tasks/validate-task-submission-edit.js';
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
import { editTaskSubmission } from './edit-task-submission.js';

@Injectable()
export class TaskUpdateService {
  constructor(
    private readonly database: Database,
    private readonly storage: Storage,
  ) {}

  async editTask(
    projectId: string,
    taskId: string,
    actorUserId: string,
    editTaskDto: EditTaskSubmissionDto,
    uploadFiles: ITaskUploadFile[],
  ) {
    const uploadMetadata = validateTaskSubmissionEdit(
      editTaskDto,
      uploadFiles,
      readTaskSubmissionLimits(),
    );
    const retryPayload = { ...editTaskDto, files: uploadMetadata };
    const formOperationContext: ITaskFormOperationContext = {
      scope: {
        projectId,
        taskId,
        actorUserId,
        operationName: 'EDIT_TASK_SUBMISSION',
        scope: 'TASK',
        idempotencyKey: editTaskDto.idempotencyKey,
      },
      eventType: 'TASK_SUBMISSION_EDITED',
      taskSelections: editTaskDto.task ?? {},
      starterDocuments: editTaskDto.starterDocuments ?? [],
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
      const updateResult = await this.database.transaction(async (manager) => {
        const finalReplay = await lockAndReplayTaskSubmission(
          manager,
          formOperationContext,
          retryPayload,
        );
        if (finalReplay) return finalReplay;
        await editTaskSubmission(
          manager,
          projectId,
          taskId,
          actorUserId,
          editTaskDto,
          stagedFiles,
        );
        return completeTaskSubmission(
          manager,
          formOperationContext,
          retryPayload,
          {
            taskId,
            checklistCount: 0,
            activities: [],
          },
        );
      });
      if (updateResult.replayed)
        await compensateSubmissionUploads(
          this.database,
          this.storage,
          attemptedStorageKeys,
        );
      return updateResult;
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
