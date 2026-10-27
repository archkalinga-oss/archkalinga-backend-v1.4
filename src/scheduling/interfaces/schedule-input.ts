import type { WorkingCalendar } from "./working-calendar.js";
import type { ScheduleTarget } from "./schedule-target.js";
import type { ScheduleDependency } from "./schedule-dependency.js";

export interface ScheduleInput {
  projectId: string;
  startDate: string;
  requiredFinishDate?: string;
  calendar: WorkingCalendar;
  items: ScheduleTarget[];
  dependencies: ScheduleDependency[];
}
