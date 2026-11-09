import { plainToInstance } from 'class-transformer';
import { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import type { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';

/** Defaults are only for local validation; persistence receives the original patch. */
export function normalizeTaskSubmissionEdit(
  patch: EditTaskSubmissionDto,
): TaskSubmissionDto {
  const checklists =
    patch.checklists ??
    [
      ...new Set(
        (patch.dependencies ?? []).flatMap((edge) => [
          edge.predecessor,
          edge.successor,
        ]),
      ),
    ].map((localId) => ({ localId, title: localId }));
  return plainToInstance(TaskSubmissionDto, {
    idempotencyKey: patch.idempotencyKey,
    task: { title: 'Edit task', ...patch.task },
    checklists: checklists.map((item) => ({
      ...item,
      localId: item.localId ?? ('id' in item ? item.id : undefined),
    })),
    dependencies: patch.dependencies ?? [],
    taskDependencies: patch.taskDependencies ?? [],
    starterDocuments: (patch.starterDocuments ?? []).filter(
      (document) => document.mode !== undefined,
    ),
  });
}
