import { TASK_SUBMISSION_LIMITS } from '../../constants/task-submission-limits.js';
import type { ITaskFormLimits } from '../../interfaces/task-form-limits.interface.js';

function limit(name: string, maximum: number): number {
  const value =
    process.env[name] === undefined ? maximum : Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1 || value > maximum)
    throw new Error(`INVALID_${name}`);
  return value;
}

export function readTaskSubmissionLimits(): ITaskFormLimits {
  return {
    TASK_SUBMISSION_MAX_CHECKLISTS: limit(
      'TASK_SUBMISSION_MAX_CHECKLISTS',
      TASK_SUBMISSION_LIMITS.TASK_SUBMISSION_MAX_CHECKLISTS,
    ),
    TASK_SUBMISSION_MAX_FILES: limit(
      'TASK_SUBMISSION_MAX_FILES',
      TASK_SUBMISSION_LIMITS.TASK_SUBMISSION_MAX_FILES,
    ),
    TASK_SUBMISSION_MAX_FILE_BYTES: limit(
      'TASK_SUBMISSION_MAX_FILE_BYTES',
      TASK_SUBMISSION_LIMITS.TASK_SUBMISSION_MAX_FILE_BYTES,
    ),
    TASK_SUBMISSION_MAX_JSON_BYTES: limit(
      'TASK_SUBMISSION_MAX_JSON_BYTES',
      TASK_SUBMISSION_LIMITS.TASK_SUBMISSION_MAX_JSON_BYTES,
    ),
  };
}
