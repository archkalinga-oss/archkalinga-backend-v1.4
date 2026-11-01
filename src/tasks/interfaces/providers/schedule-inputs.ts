import type {
  changeScheduleInputs,
  addDependency,
  deleteDependency,
} from '../../services/scheduling/schedule-inputs.js';

export interface ScheduleInputsOperations {
  changeScheduleInputs: typeof changeScheduleInputs;
  addDependency: typeof addDependency;
  deleteDependency: typeof deleteDependency;
}
