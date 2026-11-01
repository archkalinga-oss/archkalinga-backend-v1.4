import type { TaskSubmissionsOperations } from '../../interfaces/providers/task-submissions.js';
import type { ValueProvider } from '@nestjs/common';
import { createTaskSubmission } from '../../services/creation/create-task-submission.js';

export const TASK_SUBMISSIONS = Symbol('TASK_SUBMISSIONS');

export const taskSubmissions: TaskSubmissionsOperations = {
  createTaskSubmission,
};

export const taskSubmissionsProvider: ValueProvider<typeof taskSubmissions> = {
  provide: TASK_SUBMISSIONS,
  useValue: taskSubmissions,
};
