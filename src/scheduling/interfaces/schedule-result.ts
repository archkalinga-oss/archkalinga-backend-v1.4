import type { ScheduleOutput } from './schedule-output.js';

export interface ScheduleResult {
  algorithmVersion: string;
  projectFinish: string;
  items: ScheduleOutput[];
}
