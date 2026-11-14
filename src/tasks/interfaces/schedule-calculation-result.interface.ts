import type { IScheduledWorkItem } from './scheduled-work-item.interface.js';

export interface IScheduleCalculationResult {
  algorithmVersion: string;
  projectFinish: string;
  items: IScheduledWorkItem[];
}
