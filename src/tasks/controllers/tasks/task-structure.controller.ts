import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { DomainError } from '../../../common/errors/domain-error.js';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import {
  ClassifyTaskDto,
  MoveTaskDto,
  ReopenTaskDto,
  RevisionDto,
} from '../../dtos/tasks/task-structure.dto.js';
import { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import { TaskCreationService } from '../../services/tasks/task-creation.service.js';
import { TaskStructureService } from '../../services/tasks/task-structure.service.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskStructureController {
  constructor(
    private readonly taskStructureService: TaskStructureService,
    private readonly taskCreationService: TaskCreationService,
  ) {}

  @ApiOperation({ operationId: 'StructureController_move' })
  @Post('tasks/:id/move')
  moveTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() moveTaskDto: MoveTaskDto,
  ) {
    return this.taskStructureService.moveTask(
      projectId,
      id,
      request.userId,
      moveTaskDto,
    );
  }

  @ApiOperation({ operationId: 'StructureController_delete' })
  @Post('tasks/:id/delete')
  deleteEmptyTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() revisionDto: RevisionDto,
  ) {
    return this.taskStructureService.deleteEmptyTask(
      projectId,
      id,
      request.userId,
      revisionDto.expectedRevision,
    );
  }

  @ApiOperation({ operationId: 'StructureController_removeReportee' })
  @Post('tasks/:id/remove-reportee')
  inheritParentTaskReportee(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() revisionDto: RevisionDto,
  ) {
    return this.taskStructureService.inheritParentTaskReportee(
      projectId,
      id,
      request.userId,
      revisionDto.expectedRevision,
    );
  }

  @ApiOperation({ operationId: 'StructureController_classify' })
  @Post('tasks/:id/classifications')
  classifyTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() classifyTaskDto: ClassifyTaskDto,
  ) {
    return this.taskStructureService.classifyTask(
      projectId,
      id,
      request.userId,
      classifyTaskDto,
    );
  }

  @ApiOperation({ operationId: 'StructureController_reopen' })
  @Post('tasks/:id/reopen')
  reopenTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() reopenTaskDto: ReopenTaskDto,
  ) {
    return this.taskStructureService.reopenTask(
      projectId,
      id,
      request.userId,
      reopenTaskDto,
    );
  }

  @ApiOperation({ operationId: 'StructureController_branch' })
  @Post('checklist/:id/branch')
  branchChecklistEntry(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() taskSubmissionDto: TaskSubmissionDto,
  ) {
    if (taskSubmissionDto.branchFrom?.checklistItemId !== id)
      throw new DomainError('BRANCH_SOURCE_REQUIRED', 400);
    return this.taskCreationService.createTask(
      projectId,
      request.userId,
      taskSubmissionDto,
      [],
    );
  }
}
