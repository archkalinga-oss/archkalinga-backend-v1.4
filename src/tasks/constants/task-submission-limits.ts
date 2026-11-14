/** Maximum allowed settings; environment values may lower these limits. */
export const TASK_SUBMISSION_LIMITS = {
  TASK_SUBMISSION_MAX_CHECKLISTS: 100,
  TASK_SUBMISSION_MAX_FILES: 25,
  TASK_SUBMISSION_MAX_FILE_BYTES: 10 * 1024 * 1024,
  TASK_SUBMISSION_MAX_JSON_BYTES: 2 * 1024 * 1024,
} as const;
