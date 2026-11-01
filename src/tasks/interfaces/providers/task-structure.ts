import type {
  moveTask,
  deleteEmptyTask,
  inheritParentTaskReportee,
  classifyTask,
} from '../../services/structure/change-task-structure.js';

export interface TaskStructureOperations {
  moveTask: typeof moveTask;
  deleteEmptyTask: typeof deleteEmptyTask;
  inheritParentTaskReportee: typeof inheritParentTaskReportee;
  classifyTask: typeof classifyTask;
}
