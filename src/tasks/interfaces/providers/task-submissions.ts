import type { createTaskSubmission } from '../../services/creation/create-task-submission.js';

export interface TaskSubmissionsOperations {
  createTaskSubmission: typeof createTaskSubmission;
}
