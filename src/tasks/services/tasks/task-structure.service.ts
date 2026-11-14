import { lockActorAndProject } from '../shared/lock-actor-and-project.js';
import { branchChecklistEntry } from './branch-checklist-entry.js';
import {
  classifyTask,
  deleteEmptyTask,
  inheritParentTaskReportee,
  moveTask,
} from './change-task-structure.js';
import { lockTaskMembers } from './lock-task-members.js';
import { reopenTask } from './reopen-task.js';

import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import type {
  ClassifyTaskDto,
  MoveTaskDto,
} from '../../dtos/tasks/task-structure.dto.js';

import type {
  BranchChecklistEntryDto,
  ReopenTaskDto,
} from '../../dtos/tasks/task-structure.dto.js';

@Injectable()
export class TaskStructureService {
  constructor(private readonly database: Database) {}

  moveTask(
    projectId: string,
    taskId: string,
    userId: string,
    moveTaskDto: MoveTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await moveTask(manager, projectId, taskId, userId, moveTaskDto);
      return { id: taskId };
    });
  }

  deleteEmptyTask(
    projectId: string,
    taskId: string,
    userId: string,
    expectedRevision: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await deleteEmptyTask(
        manager,
        projectId,
        taskId,
        userId,
        expectedRevision,
      );
      return { id: taskId };
    });
  }

  inheritParentTaskReportee(
    projectId: string,
    taskId: string,
    userId: string,
    expectedRevision: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await inheritParentTaskReportee(
        manager,
        projectId,
        taskId,
        userId,
        expectedRevision,
      );
      return { id: taskId };
    });
  }

  classifyTask(
    projectId: string,
    taskId: string,
    userId: string,
    classifyTaskDto: ClassifyTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await classifyTask(manager, projectId, taskId, userId, classifyTaskDto);
      return { id: taskId };
    });
  }

  reopenTask(
    projectId: string,
    taskId: string,
    userId: string,
    reopenTaskDto: ReopenTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return reopenTask(manager, projectId, taskId, userId, reopenTaskDto);
    });
  }

  branchChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    branchChecklistEntryDto: BranchChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockTaskMembers(
        manager,
        projectId,
        userId,
        branchChecklistEntryDto.assigneeMembershipIds,
      );
      return branchChecklistEntry(
        manager,
        projectId,
        entryId,
        userId,
        branchChecklistEntryDto,
      );
    });
  }
}
