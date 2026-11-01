import type { ScheduleCalculationsOperations } from '../../interfaces/providers/schedule-calculations.js';
import type { ValueProvider } from '@nestjs/common';
import { recalculateProject } from '../../services/scheduling/recalculate-project.js';

export const SCHEDULE_CALCULATIONS = Symbol('SCHEDULE_CALCULATIONS');

export const scheduleCalculations: ScheduleCalculationsOperations = {
  recalculateProject,
};

export const scheduleCalculationsProvider: ValueProvider<
  typeof scheduleCalculations
> = {
  provide: SCHEDULE_CALCULATIONS,
  useValue: scheduleCalculations,
};
