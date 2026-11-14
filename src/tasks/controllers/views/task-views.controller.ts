import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Request } from 'express';
import { DomainError } from '../../../common/errors/domain-error.js';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { TaskViewsService } from '../../services/views/task-views.service.js';

import { TaskPageDto } from '../../dtos/shared/task-page.dto.js';
import { TaskSearchDto } from '../../dtos/views/task-search.dto.js';
import { ProjectViewDto } from '../../dtos/views/task-view.dto.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskViewsController {
  constructor(private readonly taskViewsService: TaskViewsService) {}

  @ApiOperation({ operationId: 'CollaborationController_view' })
  @Get('views/:kind')
  getTaskView(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Req() request: Request & { userId: string },
    @Query() query: ProjectViewDto,
  ) {
    if (kind !== 'tree' && kind !== 'board')
      throw new DomainError('NOT_FOUND', 404);
    return this.taskViewsService.getTaskView(
      projectId,
      request.userId,
      kind,
      query,
    );
  }

  @ApiOperation({ operationId: 'CollaborationController_search' })
  @Get('search')
  searchTasks(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
    @Query() query: TaskSearchDto,
  ) {
    return this.taskViewsService.searchTasks(projectId, request.userId, query);
  }

  @ApiOperation({ operationId: 'CollaborationController_dependencies' })
  @Get('dependencies')
  listTaskDependencies(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
  ) {
    return this.taskViewsService.listTaskDependencies(
      projectId,
      request.userId,
    );
  }

  @ApiOperation({ operationId: 'CollaborationController_activity' })
  @Get('activity')
  listTaskActivity(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: Request & { userId: string },
    @Query() query: TaskPageDto,
  ) {
    return this.taskViewsService.listTaskActivity(
      projectId,
      request.userId,
      query,
    );
  }
}
