import type { DependencyType } from '../enums/dependency-type.js';

export interface ITaskDependencyInput {
  predecessorTaskId: string;
  type: DependencyType;
  lagDays: number;
}
