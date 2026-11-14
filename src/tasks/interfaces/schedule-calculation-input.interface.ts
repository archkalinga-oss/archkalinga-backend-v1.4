import type { IScheduleDependency } from './schedule-dependency.interface.js';
import type { IScheduleTarget } from './schedule-target.interface.js';
import type { IWorkingCalendar } from './working-calendar.interface.js';

export interface IScheduleCalculationInput {
  projectId: string;
  startDate: string;
  requiredFinishDate?: string;
  calendar: IWorkingCalendar;
  items: IScheduleTarget[];
  dependencies: IScheduleDependency[];
}
