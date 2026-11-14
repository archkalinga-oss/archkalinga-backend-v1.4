import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { taskUpdateMemberships } from '../../helpers/tasks/task-update-memberships.js';
import { listTasks, readTask } from '../../queries/tasks/read-tasks.js';
import { withTaskActorTransaction } from '../shared/with-task-actor-transaction.js';
import { lockTaskMembers } from './lock-task-members.js';
import { applyTaskUpdate } from './task-updates.js';

import type {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../../dtos/tasks/task-mutation.dto.js';
import type { TaskUpdateCommand } from '../../interfaces/task-update.js';

import type { TaskListDto } from '../../dtos/tasks/task-list.dto.js';

@Injectable()
export class TasksService {
  constructor(private readonly database: Database) {}

  updateTask(
    projectId: string,
    taskId: string,
    userId: string,
    updateTaskDto: UpdateTaskDto,
  ) {
    return this.runTaskUpdate(projectId, taskId, userId, {
      operationName: 'UPDATE_TASK',
      input: updateTaskDto,
    });
  }

  assignTask(
    projectId: string,
    taskId: string,
    userId: string,
    assignTaskDto: AssignTaskDto,
  ) {
    return this.runTaskUpdate(projectId, taskId, userId, {
      operationName: 'ASSIGN_TASK',
      input: assignTaskDto,
    });
  }

  changeTaskReportee(
    projectId: string,
    taskId: string,
    userId: string,
    changeTaskReporteeDto: ChangeTaskReporteeDto,
  ) {
    return this.runTaskUpdate(projectId, taskId, userId, {
      operationName: 'CHANGE_REPORTEE',
      input: changeTaskReporteeDto,
    });
  }

  addChecklistEntry(
    projectId: string,
    taskId: string,
    userId: string,
    addChecklistEntryDto: AddChecklistEntryDto,
  ) {
    return this.runTaskUpdate(projectId, taskId, userId, {
      operationName: 'ADD_CHECKLIST_ITEM',
      input: addChecklistEntryDto,
    });
  }

  private runTaskUpdate(
    projectId: string,
    taskId: string,
    userId: string,
    operation: TaskUpdateCommand,
  ) {
    return this.database.transaction(async (manager) => {
      const ids = taskUpdateMemberships(operation);
      await lockTaskMembers(
        manager,
        projectId,
        userId,
        ids,
        operation.operationName === 'ASSIGN_TASK'
          ? (operation.input.assigneeUserIds ?? [])
          : [],
      );
      const result = await applyTaskUpdate(
        manager,
        projectId,
        taskId,
        userId,
        operation,
      );
      if (operation.operationName === 'CHANGE_REPORTEE')
        return { ...result, taskId };
      return {
        ...result,
        current: await readTask(manager, projectId, taskId, userId),
      };
    });
  }

  listTasks(projectId: string, userId: string, page: TaskListDto) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => listTasks(manager, projectId, userId, page),
    );
  }

  getTask(projectId: string, taskId: string, userId: string) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      (manager) => readTask(manager, projectId, taskId, userId),
    );
  }
}
