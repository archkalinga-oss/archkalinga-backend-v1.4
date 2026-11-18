import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';

/** Preserve the established creation fingerprint, including compatibility membership inputs. */
export function buildTaskFormRetryPayload(
  taskSubmissionDto: TaskSubmissionDto,
  metadata: Omit<IStagedTaskFile, 'storageKey'>[],
) {
  return {
    ...taskSubmissionDto,
    task: {
      ...taskSubmissionDto.task,
      // Retain historical retry fingerprints; ancestry is no longer writable.
      parentTaskId: null,
      assigneeUserIds: taskSubmissionDto.task.assigneeUserIds ?? [],
    },
    files: metadata,
    membershipIds: [
      ...new Set([
        ...taskSubmissionDto.task.assigneeMembershipIds,
        ...(taskSubmissionDto.task.reporteeMembershipId
          ? [taskSubmissionDto.task.reporteeMembershipId]
          : []),
      ]),
    ],
  };
}
