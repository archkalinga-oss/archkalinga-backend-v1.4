import { DomainError } from '../../../common/errors/domain-error.js';
import type { TaskSubmissionInput } from '../../dtos/tasks/task-submission.dto.js';
import type { ITaskFormLimits } from '../../interfaces/task-form-limits.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';
import { assertBranchChecklist } from '../checklists/branch-checklist.js';
import {
  assertDependencyLag,
  assertScheduleDuration,
} from '../scheduling/schedule-numbers.js';
import {
  validateChecklistDependencies,
  validateDocumentSources,
  validateSubmissionFiles,
} from './task-submission-validation.js';

/** Validate local graph before taking a project lock or uploading bytes. CPM revalidates the resolved global graph. */
export function validateTaskSubmission(
  input: TaskSubmissionInput,
  files: ITaskUploadFile[],
  limits: ITaskFormLimits,
) {
  if (
    input.checklists.length > limits.TASK_SUBMISSION_MAX_CHECKLISTS ||
    files.length > limits.TASK_SUBMISSION_MAX_FILES ||
    Buffer.byteLength(JSON.stringify(input)) >
      limits.TASK_SUBMISSION_MAX_JSON_BYTES
  )
    throw new DomainError('TASK_SUBMISSION_TOO_LARGE', 413);
  for (const item of [input.task, ...input.checklists])
    if (item.durationDays !== undefined)
      assertScheduleDuration(item.durationDays);
  for (const edge of [...input.dependencies, ...input.taskDependencies])
    assertDependencyLag(edge.lagDays);
  validateDocumentSources(input.starterDocuments);
  const ids = new Set(input.checklists.map((entry) => entry.localId));
  if (ids.size !== input.checklists.length)
    throw new DomainError('DUPLICATE_LOCAL_ID', 400);
  if (input.branchFrom) {
    assertBranchChecklist(input.checklists);
    if (input.task.parentTaskId)
      throw new DomainError('INVALID_BRANCH_TASK_SUBMISSION', 400);
  }
  validateChecklistDependencies(ids, input.dependencies);
  return validateSubmissionFiles(input.starterDocuments, files, limits);
}
