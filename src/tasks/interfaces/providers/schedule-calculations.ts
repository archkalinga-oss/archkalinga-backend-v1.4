import type { recalculateProject } from '../../services/scheduling/recalculate-project.js';

export interface ScheduleCalculationsOperations {
  recalculateProject: typeof recalculateProject;
}
