import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { TaskAssignmentConsentService } from '../../services/updates/task-assignment-consent.service.js';
import {
  TaskAssignmentDecisionDto,
  TaskAssignmentListDto,
} from '../../dtos/updates/task-assignment-decision.dto.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskAssignmentConsentController {
  constructor(private readonly service: TaskAssignmentConsentService) {}

  @ApiOperation({
    operationId: 'TaskAssignmentConsentController_list',
    description:
      'Recipients can list their pending offers without project membership. Filtering by taskId requires task-manager access.',
  })
  @Get('assignment-requests')
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() input: TaskAssignmentListDto,
  ) {
    return this.service.list(projectId, request.userId, input);
  }

  @ApiOperation({
    operationId: 'TaskAssignmentConsentController_decide',
    description:
      'Only the recipient can decide. Declining does not require membership; accepting requires active workspace and project membership and otherwise returns ASSIGNEE_MEMBERSHIP_REQUIRED. Offers never enroll users.',
  })
  @Post('tasks/:taskId/assignment-decision')
  decide(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() input: TaskAssignmentDecisionDto,
  ) {
    return this.service.decide(projectId, taskId, request.userId, input);
  }
}
