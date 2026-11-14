import { DomainError } from '../../../common/errors/domain-error.js';
import type { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import type { ITaskFormLimits } from '../../interfaces/task-form-limits.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';
import {
  assertDependencyLag,
  assertScheduleDuration,
} from '../scheduling/schedule-numbers.js';
import { measureTaskEdit } from './measure-task-edit.js';
import {
  validateChecklistDependencies,
  validateDocumentSources,
  validateSubmissionFiles,
} from './task-submission-validation.js';

/** Validate only requested edit fields; omitted values never become fabricated task data. */
export function validateTaskSubmissionEdit(
  editTaskSubmissionDto: EditTaskSubmissionDto,
  files: ITaskUploadFile[],
  limits: ITaskFormLimits,
) {
  const checklists = editTaskSubmissionDto.checklists ?? [];
  if (
    checklists.length > limits.TASK_SUBMISSION_MAX_CHECKLISTS ||
    files.length > limits.TASK_SUBMISSION_MAX_FILES ||
    measureTaskEdit(editTaskSubmissionDto) >
      limits.TASK_SUBMISSION_MAX_JSON_BYTES
  )
    throw new DomainError('TASK_SUBMISSION_TOO_LARGE', 413);
  for (const item of [editTaskSubmissionDto.task ?? {}, ...checklists])
    if (item.durationDays !== undefined)
      assertScheduleDuration(item.durationDays);
  const dependencies = (editTaskSubmissionDto.dependencies ?? []).map(
    (edge) => ({
      ...edge,
      lagDays: edge.lagDays ?? 0,
    }),
  );
  for (const edge of [
    ...dependencies,
    ...(editTaskSubmissionDto.taskDependencies ?? []),
  ])
    assertDependencyLag(edge.lagDays ?? 0);
  const documents = (editTaskSubmissionDto.starterDocuments ?? []).filter(
    (document) => document.mode !== undefined,
  );
  validateDocumentSources(documents);
  const ids =
    editTaskSubmissionDto.checklists === undefined
      ? new Set(
          dependencies.flatMap((edge) => [edge.predecessor, edge.successor]),
        )
      : new Set(checklists.map((item) => item.localId ?? item.id));
  if (
    editTaskSubmissionDto.checklists !== undefined &&
    ids.size !== checklists.length
  )
    throw new DomainError('DUPLICATE_LOCAL_ID', 400);
  validateChecklistDependencies(ids, dependencies);
  return validateSubmissionFiles(documents, files, limits);
}
