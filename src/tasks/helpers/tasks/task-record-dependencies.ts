import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';

export function taskRecordDependencies(input: ILegacyTaskCreationInput) {
  return (
    input.dependencies ??
    input.dependencyIds?.map((dependsOnTaskId) => ({
      dependsOnTaskId,
      dependencyType: 'FF' as const,
      lagDays: 0,
    })) ??
    []
  );
}
