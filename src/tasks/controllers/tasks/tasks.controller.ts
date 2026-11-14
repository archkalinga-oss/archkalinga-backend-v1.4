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
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { TaskListDto } from '../../dtos/tasks/task-list.dto.js';
import {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../../dtos/tasks/task-mutation.dto.js';
import { TasksService } from '../../services/tasks/tasks.service.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @ApiOperation({ operationId: 'WorkController_list' })
  @Get('tasks')
  listTasks(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() page: TaskListDto,
  ) {
    return this.tasksService.listTasks(projectId, request.userId, page);
  }

  @ApiOperation({ operationId: 'WorkController_detail' })
  @Get('tasks/:taskId')
  getTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
  ) {
    return this.tasksService.getTask(projectId, taskId, request.userId);
  }

  @ApiOperation({ operationId: 'WorkController_edit' })
  @Patch('tasks/:taskId')
  updateTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() updateTaskDto: UpdateTaskDto,
  ) {
    return this.tasksService.updateTask(
      projectId,
      taskId,
      request.userId,
      updateTaskDto,
    );
  }

  @ApiOperation({ operationId: 'WorkController_assign' })
  @Post('tasks/:taskId/assignees')
  assignTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() assignTaskDto: AssignTaskDto,
  ) {
    return this.tasksService.assignTask(
      projectId,
      taskId,
      request.userId,
      assignTaskDto,
    );
  }

  @ApiOperation({ operationId: 'WorkController_reportee' })
  @Post('tasks/:taskId/reportee')
  changeTaskReportee(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() changeTaskReporteeDto: ChangeTaskReporteeDto,
  ) {
    return this.tasksService.changeTaskReportee(
      projectId,
      taskId,
      request.userId,
      changeTaskReporteeDto,
    );
  }

  @ApiOperation({ operationId: 'WorkController_checklist' })
  @Post('tasks/:taskId/checklist')
  addChecklistEntry(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() addChecklistEntryDto: AddChecklistEntryDto,
  ) {
    return this.tasksService.addChecklistEntry(
      projectId,
      taskId,
      request.userId,
      addChecklistEntryDto,
    );
  }
}
