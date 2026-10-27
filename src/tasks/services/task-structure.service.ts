import { lockTaskMembers } from "./lock-task-members.js";
import { lockIdentity } from "../../database/locks.js";
import {
  moveTask,
  deleteEmptyTask,
  inheritParentTaskReportee,
  classifyTask,
} from "./change-task-structure.js";
import type {
  MoveTaskDto,
  ClassifyTaskDto,
} from "../dtos/task-structure.dto.js";
import { Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockProject } from "../../database/query.js";
import { reopenTask } from "./reopen-task.js";
import { branchChecklistEntry } from "./branch-checklist-entry.js";
import type {
  ReopenTaskDto,
  BranchChecklistEntryDto,
} from "../dtos/task-structure.dto.js";

@Injectable()
export class TaskStructureService {
  constructor(private readonly database: Database) {}

  moveTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: MoveTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      await moveTask(manager, projectId, taskId, userId, input);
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
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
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
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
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
    input: ClassifyTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      await classifyTask(manager, projectId, taskId, userId, input);
      return { id: taskId };
    });
  }

  reopenTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: ReopenTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return reopenTask(manager, projectId, taskId, userId, input);
    });
  }

  branchChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    input: BranchChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockTaskMembers(
        manager,
        projectId,
        userId,
        input.assigneeMembershipIds,
      );
      return branchChecklistEntry(manager, projectId, entryId, userId, input);
    });
  }
}
