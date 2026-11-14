import type { JsonValue } from '../../database/interfaces/json-value.js';
import type { ITaskDependencyInput } from './task-dependency-input.interface.js';

/** Canonical persistence input. Public/legacy selectors are resolved before writing. */
export interface ITaskPersistenceInput {
  title: string;
  description: JsonValue;
  parentTaskId?: string | null;
  taskTypeId?: string | null;
  priorityId?: string | null;
  severityId?: string | null;
  durationDays?: number;
  earliestStartDate?: string | null;
  manualStartDate?: string | null;
  manualFinishDate?: string | null;
  manualScheduleReason?: string | null;
  checklist: Array<{ title: string; description: string; orderIndex?: number }>;
  dependencies: ITaskDependencyInput[];
}
