import type { TaskStructureOperations } from '../../interfaces/providers/task-structure.js';
import type { ValueProvider } from '@nestjs/common';
import {
  moveTask,
  deleteEmptyTask,
  inheritParentTaskReportee,
  classifyTask,
} from '../../services/structure/change-task-structure.js';

export const TASK_STRUCTURE = Symbol('TASK_STRUCTURE');

export const taskStructure: TaskStructureOperations = {
  moveTask,
  deleteEmptyTask,
  inheritParentTaskReportee,
  classifyTask,
};

export const taskStructureProvider: ValueProvider<typeof taskStructure> = {
  provide: TASK_STRUCTURE,
  useValue: taskStructure,
};
