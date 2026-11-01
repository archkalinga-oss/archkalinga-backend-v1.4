import type { changeProjectPlanning } from '../../services/scheduling/change-project-planning.js';
import type { changeProjectCalendar } from '../../services/scheduling/change-project-calendar.js';
import type { restoreScheduleOverride } from '../../services/scheduling/restore-schedule-override.js';
import type { readProjectCalendar } from '../../queries/scheduling/read-project-calendar.js';
import type { readGantt } from '../../queries/scheduling/read-gantt.js';

export interface SchedulePlanningOperations {
  changeProjectPlanning: typeof changeProjectPlanning;
  changeProjectCalendar: typeof changeProjectCalendar;
  restoreScheduleOverride: typeof restoreScheduleOverride;
  readProjectCalendar: typeof readProjectCalendar;
  readGantt: typeof readGantt;
}
