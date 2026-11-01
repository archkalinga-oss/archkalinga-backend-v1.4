import { ApiOperation } from '@nestjs/swagger';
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
import type { Request } from 'express';
import { SessionGuard } from '../../../users/guards/session.guard.js';

import { TaskCommentsService } from '../../services/comments/task-comments.service.js';
import { AddTaskCommentDto } from '../../dtos/comments/task-comment.dto.js';
import { UpdateTaskCommentDto } from '../../dtos/comments/task-comment.dto.js';

import { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskCommentsController {
  constructor(private readonly service: TaskCommentsService) {}

  @ApiOperation({ operationId: 'CollaborationController_comments' })
  @Get('tasks/:taskId/comments')
  listTaskComments(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: Request & { userId: string },
    @Query() query: TaskPageDto,
  ) {
    return this.service.listTaskComments(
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
    @Body() input: AddTaskCommentDto,
  ) {
    return this.service.addTaskComment(
      projectId,
      taskId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: 'CollaborationController_edit' })
  @Patch('tasks/:taskId/comments/:id')
  editTaskComment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request & { userId: string },
    @Body() input: UpdateTaskCommentDto,
  ) {
    return this.service.editTaskComment(
      projectId,
      taskId,
      id,
      request.userId,
      input,
    );
  }
}
