import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database.ts';
import { withLockedProject } from '../helpers/transactions/with-locked-project.js';
import { taskUpdateMemberships } from '../helpers/updates/task-update-memberships.js';
import type { TaskMemberLocksOperations } from '../interfaces/providers/task-member-locks.js';
import type { TaskReadsOperations } from '../interfaces/providers/task-reads.js';
import type { TaskUpdatesOperations } from '../interfaces/providers/task-updates.js';
import { TASK_READS } from '../providers/tasks/task-reads.provider.js';
import { TASK_MEMBER_LOCKS } from '../providers/updates/task-member-locks.provider.js';
import { TASK_UPDATES } from '../providers/updates/task-updates.provider.js';

import type {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../dtos/updates/task-mutation.dto.ts';
import { type TaskUpdate } from './updates/task-updates.ts';

import type { TaskListDto } from '../dtos/tasks/task-list.dto.ts';

@Injectable()
export class TasksService {
  constructor(
    private readonly database: Database,
    @Inject(TASK_READS) private readonly taskReads: TaskReadsOperations,
    @Inject(TASK_MEMBER_LOCKS)
    private readonly taskMemberLocks: TaskMemberLocksOperations,
    @Inject(TASK_UPDATES) private readonly taskUpdates: TaskUpdatesOperations,
  ) {}

  updateTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: UpdateTaskDto,
  ) {
    return this.applyTaskUpdate(projectId, taskId, userId, {
      operationName: 'UPDATE_TASK',
      input,
    });
  }

  assignTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: AssignTaskDto,
  ) {
    return this.applyTaskUpdate(projectId, taskId, userId, {
      operationName: 'ASSIGN_TASK',
      input,
    });
  }

  changeTaskReportee(
    projectId: string,
    taskId: string,
    userId: string,
    input: ChangeTaskReporteeDto,
  ) {
    return this.applyTaskUpdate(projectId, taskId, userId, {
      operationName: 'CHANGE_REPORTEE',
      input,
    });
  }

  addChecklistEntry(
    projectId: string,
    taskId: string,
    userId: string,
    input: AddChecklistEntryDto,
  ) {
    return this.applyTaskUpdate(projectId, taskId, userId, {
      operationName: 'ADD_CHECKLIST_ITEM',
      input,
    });
  }

  private applyTaskUpdate(
    projectId: string,
    taskId: string,
    userId: string,
    operation: TaskUpdate,
  ) {
    return this.database.transaction(async (manager) => {
      const ids = taskUpdateMemberships(operation);
      await this.taskMemberLocks.lockTaskMembers(
        manager,
        projectId,
        userId,
        ids,
        operation.operationName === 'ASSIGN_TASK'
          ? (operation.input.assigneeUserIds ?? [])
          : [],
      );
      const result = await this.taskUpdates.applyTaskUpdate(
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
        current: await this.taskReads.readTask(
          manager,
          projectId,
          taskId,
          userId,
        ),
      };
    });
  }

  listTasks(projectId: string, userId: string, page: TaskListDto) {
    return withLockedProject(this.database, projectId, userId, (manager) =>
      this.taskReads.listTasks(manager, projectId, userId, page),
    );
  }

  getTask(projectId: string, taskId: string, userId: string) {
    return withLockedProject(this.database, projectId, userId, (manager) =>
      this.taskReads.readTask(manager, projectId, taskId, userId),
    );
  }
}
