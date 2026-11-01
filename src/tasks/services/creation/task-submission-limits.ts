import type { TaskSubmissionLimits } from '../../interfaces/task-submission-limits.js';

function limit(name: string, maximum: number): number {
  const value =
    process.env[name] === undefined ? maximum : Number(process.env[name]);
  if (!Number.isInteger(value) || value < 1 || value > maximum)
    throw new Error(`INVALID_${name}`);
  return value;
}

export function taskSubmissionLimits(): TaskSubmissionLimits {
  return {
    TASK_SUBMISSION_MAX_CHECKLISTS: limit(
      'TASK_SUBMISSION_MAX_CHECKLISTS',
      100,
    ),
    TASK_SUBMISSION_MAX_FILES: limit('TASK_SUBMISSION_MAX_FILES', 25),
    TASK_SUBMISSION_MAX_FILE_BYTES: limit(
      'TASK_SUBMISSION_MAX_FILE_BYTES',
      10 * 1024 * 1024,
    ),
    TASK_SUBMISSION_MAX_JSON_BYTES: limit(
      'TASK_SUBMISSION_MAX_JSON_BYTES',
      2 * 1024 * 1024,
    ),
  };
}
