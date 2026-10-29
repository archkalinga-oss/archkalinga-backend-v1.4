import type { ScheduleDependency } from './schedule-dependency.js';

export interface ScheduleEdge extends ScheduleDependency {
  predecessorId: string;
  successorId: string;
}
