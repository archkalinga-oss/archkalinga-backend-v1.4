import { ApiOperation } from "@nestjs/swagger";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { SessionGuard } from "../../users/guards/session.guard.js";
import { TasksService } from "../services/tasks.service.js";
import { CreateTaskDto } from "../dtos/create-task.dto.js";
import {
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
  AddChecklistEntryDto,
} from "../dtos/task-mutation.dto.js";
import { TaskListDto } from "../dtos/task-list.dto.js";

@Controller("projects/:projectId")
@UseGuards(SessionGuard)
export class TasksController {
  constructor(private readonly service: TasksService) {}

  @ApiOperation({ operationId: "WorkController_create" })
  @Post("tasks")
  createTask(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() input: CreateTaskDto,
  ) {
    return this.service.createTask(projectId, request.userId, input);
  }

  @ApiOperation({ operationId: "WorkController_list" })
  @Get("tasks")
  listTasks(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() page: TaskListDto,
  ) {
    return this.service.listTasks(projectId, request.userId, page);
  }

  @ApiOperation({ operationId: "WorkController_detail" })
  @Get("tasks/:taskId")
  getTask(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
  ) {
    return this.service.getTask(projectId, taskId, request.userId);
  }

  @ApiOperation({ operationId: "WorkController_edit" })
  @Patch("tasks/:taskId")
  updateTask(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() input: UpdateTaskDto,
  ) {
    return this.service.updateTask(projectId, taskId, request.userId, input);
  }

  @ApiOperation({ operationId: "WorkController_assign" })
  @Post("tasks/:taskId/assignees")
  assignTask(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() input: AssignTaskDto,
  ) {
    return this.service.assignTask(projectId, taskId, request.userId, input);
  }

  @ApiOperation({ operationId: "WorkController_reportee" })
  @Post("tasks/:taskId/reportee")
  changeTaskReportee(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() input: ChangeTaskReporteeDto,
  ) {
    return this.service.changeTaskReportee(
      projectId,
      taskId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: "WorkController_checklist" })
  @Post("tasks/:taskId/checklist")
  addChecklistEntry(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("taskId", ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() input: AddChecklistEntryDto,
  ) {
    return this.service.addChecklistEntry(
      projectId,
      taskId,
      request.userId,
      input,
    );
  }
}
