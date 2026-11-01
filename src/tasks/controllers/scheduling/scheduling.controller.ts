import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { SchedulingService } from '../../services/scheduling/scheduling.service.js';
import { targetKind } from '../../queries/scheduling/schedule-access.js';
import {
  ScheduleOverrideDto,
  AddDependencyDto,
  ScheduleRevisionDto,
} from '../../dtos/scheduling/scheduling.dto.js';
import { ListQueryDto } from '../../../common/http/dtos/list-query.dto.js';

@Controller('projects/:projectId/schedule')
@UseGuards(SessionGuard)
export class SchedulingController {
  constructor(private readonly service: SchedulingService) {}

  @ApiOperation({ operationId: 'ScheduleItemsController_override' })
  @Put('items/:kind/:id')
  changeScheduleInputs(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: ScheduleOverrideDto,
  ) {
    return this.service.changeScheduleInputs(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      input,
    );
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_dependency' })
  @Post('dependencies/:kind')
  addDependency(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Req() request: { userId: string },
    @Body() input: AddDependencyDto,
  ) {
    return this.service.addDependency(
      projectId,
      request.userId,
      targetKind(kind),
      input,
    );
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_removeDependency' })
  @Delete('dependencies/:kind/:id')
  deleteDependency(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() input: ScheduleRevisionDto,
  ) {
    return this.service.deleteDependency(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      input,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_runs' })
  @Get('runs')
  listScheduleRuns(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() page: ListQueryDto,
  ) {
    return this.service.listScheduleRuns(projectId, request.userId, page);
  }

  @ApiOperation({ operationId: 'SchedulingController_item' })
  @Get('items/:kind/:id')
  getScheduleResult(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Query('runId', new ParseUUIDPipe({ optional: true })) runId?: string,
  ) {
    return this.service.getScheduleResult(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      runId,
    );
  }
}
