import type { ScheduleInputsOperations } from '../../interfaces/providers/schedule-inputs.js';
import type { ValueProvider } from '@nestjs/common';
import {
  changeScheduleInputs,
  addDependency,
  deleteDependency,
} from '../../services/scheduling/schedule-inputs.js';

export const SCHEDULE_INPUTS = Symbol('SCHEDULE_INPUTS');

export const scheduleInputs: ScheduleInputsOperations = {
  changeScheduleInputs,
  addDependency,
  deleteDependency,
};

export const scheduleInputsProvider: ValueProvider<typeof scheduleInputs> = {
  provide: SCHEDULE_INPUTS,
  useValue: scheduleInputs,
};
