import { Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockTaskMembers } from "./lock-task-members.js";
import { lockProject } from "../../database/query.js";
import { createTask } from "./create-task.js";
import { applyTaskUpdate, type TaskUpdate } from "./task-updates.js";
import type {
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
  AddChecklistEntryDto,
} from "../dtos/task-mutation.dto.js";
import { listTasks, readTask } from "../queries/read-tasks.js";
import type { CreateTaskDto } from "../dtos/create-task.dto.js";
import type { TaskListDto } from "../dtos/task-list.dto.js";

@Injectable()
export class TasksService {
  constructor(private readonly database: Database) {}

  createTask(projectId: string, userId: string, input: CreateTaskDto) {
    return this.database.transaction(async (manager) => {
      await lockTaskMembers(
        manager,
        projectId,
        userId,
        input.assigneeMembershipIds ?? [],
        input.assignedMembers?.map((member) => member.userId) ?? [],
      );
      const result = await createTask(manager, projectId, userId, input);
      return readTask(manager, projectId, result.taskId, userId);
    });
  }

  updateTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: UpdateTaskDto,
  ) {
    return this.applyTaskUpdate(projectId, taskId, userId, {
      operationName: "UPDATE_TASK",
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
      operationName: "ASSIGN_TASK",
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
      operationName: "CHANGE_REPORTEE",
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
      operationName: "ADD_CHECKLIST_ITEM",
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
      const ids =
        operation.operationName === "ASSIGN_TASK"
          ? operation.input.assigneeMembershipIds
          : operation.operationName === "CHANGE_REPORTEE"
            ? [operation.input.membershipId]
            : [];
      await lockTaskMembers(manager, projectId, userId, ids);
      const result = await applyTaskUpdate(
        manager,
        projectId,
        taskId,
        userId,
        operation,
      );
      if (operation.operationName === "CHANGE_REPORTEE")
        return { ...result, taskId };
      return {
        ...result,
        current: await readTask(manager, projectId, taskId, userId),
      };
    });
  }

  listTasks(projectId: string, userId: string, page: TaskListDto) {
    return this.database.transaction(async (manager) => {
      await lockProject(manager, projectId);
      return listTasks(manager, projectId, userId, page);
    });
  }

  getTask(projectId: string, taskId: string, userId: string) {
    return this.database.transaction(async (manager) => {
      await lockProject(manager, projectId);
      return readTask(manager, projectId, taskId, userId);
    });
  }
}
