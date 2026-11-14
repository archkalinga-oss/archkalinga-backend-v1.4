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
import type { Request } from 'express';
import { SessionGuard } from '../../../users/guards/session.guard.js';

import {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
} from '../../dtos/comments/task-comment.dto.js';
import { TaskCommentsService } from '../../services/comments/task-comments.service.js';

import { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskCommentsController {
  constructor(private readonly taskCommentsService: TaskCommentsService) {}

  @ApiOperation({ operationId: 'CollaborationController_comments' })
  @Get('tasks/:taskId/comments')
  listTaskComments(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Query() query: TaskPageDto,
  ) {
    return this.taskCommentsService.listTaskComments(
      projectId,
      taskId,
      request.userId,
      query,
    );
  }

  @ApiOperation({ operationId: 'CollaborationController_comment' })
  @Post('tasks/:taskId/comments')
  addTaskComment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Body() addTaskCommentDto: AddTaskCommentDto,
  ) {
    return this.taskCommentsService.addTaskComment(
      projectId,
      taskId,
      request.userId,
      addTaskCommentDto,
    );
  }

  @ApiOperation({ operationId: 'CollaborationController_edit' })
  @Patch('tasks/:taskId/comments/:id')
  editTaskComment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() updateTaskCommentDto: UpdateTaskCommentDto,
  ) {
    return this.taskCommentsService.editTaskComment(
      projectId,
      taskId,
      id,
      request.userId,
      updateTaskCommentDto,
    );
  }
}
