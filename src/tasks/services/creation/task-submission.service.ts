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
}
