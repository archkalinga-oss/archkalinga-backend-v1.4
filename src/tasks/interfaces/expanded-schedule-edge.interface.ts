import type { IScheduleDependency } from './schedule-dependency.interface.js';

export interface IExpandedScheduleEdge extends IScheduleDependency {
  predecessorId: string;
  successorId: string;
}
