import type {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../dtos/tasks/task-mutation.dto.js';

export type TaskUpdateCommand =
  | { operationName: 'ASSIGN_TASK'; input: AssignTaskDto }
  | { operationName: 'CHANGE_REPORTEE'; input: ChangeTaskReporteeDto }
  | { operationName: 'UPDATE_TASK'; input: UpdateTaskDto }
  | { operationName: 'ADD_CHECKLIST_ITEM'; input: AddChecklistEntryDto };
