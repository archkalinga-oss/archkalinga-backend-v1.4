import { readTaskForm } from '../../queries/creation/read-task-form.js';
import { withTaskActorTransaction } from '../../helpers/transactions/with-task-actor-transaction.js';
import type { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';
import { normalizeTaskSubmissionEdit } from '../updates/normalize-task-submission-edit.js';
import { Inject, Injectable } from '@nestjs/common';
import { Storage } from '../../../common/storage/storage.js';
import { Database } from '../../../database/database.js';
import type { TaskSubmissionsOperations } from '../../interfaces/providers/task-submissions.js';
import { TASK_SUBMISSIONS } from '../../providers/creation/task-submissions.provider.js';

import { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import type { TaskSubmissionFile } from '../../interfaces/task-submission-file.js';

@Injectable()
export class TaskSubmissionService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Storage) private readonly storage: Storage,
    @Inject(TASK_SUBMISSIONS)
    private readonly taskSubmissions: TaskSubmissionsOperations,
  ) {}

  getTaskForm(projectId: string, taskId: string, userId: string) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => readTaskForm(manager, projectId, taskId, userId),
    );
  }

  createTask(
    projectId: string,
    userId: string,
    input: TaskSubmissionDto,
    files: TaskSubmissionFile[],
  ) {
    return this.taskSubmissions.createTaskSubmission(
      this.database,
      this.storage,
      projectId,
      userId,
      input,
      files,
    );
  }

  editTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: EditTaskSubmissionDto,
    files: TaskSubmissionFile[],
  ) {
    return this.taskSubmissions.createTaskSubmission(
      this.database,
      this.storage,
      projectId,
      userId,
      normalizeTaskSubmissionEdit(input),
      files,
      { taskId, patch: input },
    );
  }
}
