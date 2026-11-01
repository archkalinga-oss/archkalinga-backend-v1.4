import type { SchedulePlanningOperations } from '../../interfaces/providers/schedule-planning.js';
import type { ValueProvider } from '@nestjs/common';
import { changeProjectPlanning } from '../../services/scheduling/change-project-planning.js';
import { changeProjectCalendar } from '../../services/scheduling/change-project-calendar.js';
import { restoreScheduleOverride } from '../../services/scheduling/restore-schedule-override.js';
import { readProjectCalendar } from '../../queries/scheduling/read-project-calendar.js';
import { readGantt } from '../../queries/scheduling/read-gantt.js';

export const SCHEDULE_PLANNING = Symbol('SCHEDULE_PLANNING');

export const schedulePlanning: SchedulePlanningOperations = {
  changeProjectPlanning,
  changeProjectCalendar,
  restoreScheduleOverride,
  readProjectCalendar,
  readGantt,
};

export const schedulePlanningProvider: ValueProvider<typeof schedulePlanning> =
  {
    provide: SCHEDULE_PLANNING,
    useValue: schedulePlanning,
  };
