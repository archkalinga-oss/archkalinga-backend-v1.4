import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { TaskStructureService } from '../../services/structure/task-structure.service.js';
import {
  ReopenTaskDto,
  BranchChecklistEntryDto,
  MoveTaskDto,
  ClassifyTaskDto,
  RevisionDto,
} from '../../dtos/structure/task-structure.dto.js';

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class TaskStructureController {
  constructor(private readonly service: TaskStructureService) {}

  @ApiOperation({ operationId: 'StructureController_move' })
  @Post('tasks/:id/move')
  moveTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: MoveTaskDto,
  ) {
    return this.service.moveTask(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: 'StructureController_delete' })
  @Post('tasks/:id/delete')
  deleteEmptyTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: RevisionDto,
  ) {
    return this.service.deleteEmptyTask(
      projectId,
      id,
      request.userId,
      input.expectedRevision,
    );
  }

  @ApiOperation({ operationId: 'StructureController_removeReportee' })
  @Post('tasks/:id/remove-reportee')
  inheritParentTaskReportee(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: RevisionDto,
  ) {
    return this.service.inheritParentTaskReportee(
      projectId,
      id,
      request.userId,
      input.expectedRevision,
    );
  }

  @ApiOperation({ operationId: 'StructureController_classify' })
  @Post('tasks/:id/classifications')
  classifyTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: ClassifyTaskDto,
  ) {
    return this.service.classifyTask(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: 'StructureController_reopen' })
  @Post('tasks/:id/reopen')
  reopenTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: ReopenTaskDto,
  ) {
    return this.service.reopenTask(projectId, id, request.userId, input);
  }

  @ApiOperation({ operationId: 'StructureController_branch' })
  @Post('checklist/:id/branch')
  branchChecklistEntry(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: BranchChecklistEntryDto,
  ) {
    return this.service.branchChecklistEntry(
      projectId,
      id,
      request.userId,
      input,
    );
  }
}
