import { taskRecordDependencies } from '../../helpers/tasks/task-record-dependencies.js';
import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';

/** Internal compatibility boundary: keep old retry payloads separate from persistence vocabulary. */
export function normalizeTaskRecordInput(
  input: ILegacyTaskCreationInput,
): ITaskPersistenceInput {
  return {
    title: input.title,
    description: input.description,
    parentTaskId: input.parentTaskId,
    taskTypeId: input.taskTypeId,
    priorityId: input.priorityId,
    severityId: input.severityId,
    durationDays: input.durationDays,
    earliestStartDate: input.earliestStartDate,
    manualStartDate: input.plannedStartDate ?? null,
    manualFinishDate: input.plannedEndDate ?? null,
    manualScheduleReason: input.manualScheduleReason,
    checklist: input.checklist ?? [],
    dependencies: taskRecordDependencies(input).map((edge) => ({
      predecessorTaskId: edge.dependsOnTaskId,
      type: edge.dependencyType ?? 'FS',
      lagDays: edge.lagDays ?? 0,
    })),
  };
}
