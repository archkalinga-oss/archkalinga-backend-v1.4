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
import { ApiOperation } from '@nestjs/swagger';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import {
  TaskAssignmentDecisionDto,
  TaskAssignmentListDto,
} from '../../dtos/tasks/task-assignment-decision.dto.js';
import { TaskAssignmentConsentService } from '../../services/tasks/task-assignment-consent.service.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskAssignmentConsentController {
  constructor(
    private readonly taskAssignmentConsentService: TaskAssignmentConsentService,
  ) {}

  @ApiOperation({
    operationId: 'TaskAssignmentConsentController_offer',
    description:
      'Recipient-only minimal offer context. Does not grant task or file access.',
  })
  @Get('assignment-requests/:assignmentId')
  getOffer(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Req() request: { userId: string },
  ) {
    return this.taskAssignmentConsentService.getOffer(
      projectId,
      assignmentId,
      request.userId,
    );
  }

  @ApiOperation({
    operationId: 'TaskAssignmentConsentController_list',
    description:
      'Recipients can list their pending offers without project membership. Filtering by taskId requires task-manager access.',
  })
  @Get('assignment-requests')
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() taskAssignmentListDto: TaskAssignmentListDto,
  ) {
    return this.taskAssignmentConsentService.list(
      projectId,
      request.userId,
      taskAssignmentListDto,
    );
  }

  @ApiOperation({
    operationId: 'TaskAssignmentConsentController_decide',
    description:
      'Only the recipient can decide. Accepting a pending assignment atomically joins its workspace and project with standard Member roles where membership is missing or inactive. Active roles are preserved. Declining does not grant membership. Acceptance retries require current access.',
  })
  @Post('tasks/:taskId/assignment-decision')
  decide(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: { userId: string },
    @Body() taskAssignmentDecisionDto: TaskAssignmentDecisionDto,
  ) {
    return this.taskAssignmentConsentService.decide(
      projectId,
      taskId,
      request.userId,
      taskAssignmentDecisionDto,
    );
  }
}
