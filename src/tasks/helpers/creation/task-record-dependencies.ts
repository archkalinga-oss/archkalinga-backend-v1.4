import type { TaskRecordInput } from '../../interfaces/task-record-input.js';

export function taskRecordDependencies(input: TaskRecordInput) {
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
