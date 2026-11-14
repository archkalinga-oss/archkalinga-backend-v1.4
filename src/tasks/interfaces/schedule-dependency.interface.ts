import type { DependencyType } from '../enums/dependency-type.js';

export interface IScheduleDependency {
  id: string;
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lagDays: number;
}
