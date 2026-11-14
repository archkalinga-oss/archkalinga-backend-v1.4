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
import { ApiOperation } from '@nestjs/swagger';
import { ListQueryDto } from '../../../common/http/dtos/list-query.dto.js';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import {
  AddDependencyDto,
  ScheduleOverrideDto,
  ScheduleRevisionDto,
} from '../../dtos/scheduling/scheduling.dto.js';
import { targetKind } from '../../queries/scheduling/schedule-access.js';
import { SchedulingService } from '../../services/scheduling/scheduling.service.js';

@Controller('projects/:projectId/schedule')
@UseGuards(SessionGuard)
export class SchedulingController {
  constructor(private readonly schedulingService: SchedulingService) {}

  @ApiOperation({ operationId: 'ScheduleItemsController_override' })
  @Put('items/:kind/:id')
  changeScheduleInputs(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() scheduleOverrideDto: ScheduleOverrideDto,
  ) {
    return this.schedulingService.changeScheduleInputs(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      scheduleOverrideDto,
    );
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_dependency' })
  @Post('dependencies/:kind')
  addDependency(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Req() request: { userId: string },
    @Body() addDependencyDto: AddDependencyDto,
  ) {
    return this.schedulingService.addDependency(
      projectId,
      request.userId,
      targetKind(kind),
      addDependencyDto,
    );
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_removeDependency' })
  @Delete('dependencies/:kind/:id')
  deleteDependency(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: { userId: string },
    @Body() scheduleRevisionDto: ScheduleRevisionDto,
  ) {
    return this.schedulingService.deleteDependency(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      scheduleRevisionDto,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_runs' })
  @Get('runs')
  listScheduleRuns(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() page: ListQueryDto,
  ) {
    return this.schedulingService.listScheduleRuns(
      projectId,
      request.userId,
      page,
    );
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
    return this.schedulingService.getScheduleResult(
      projectId,
      request.userId,
      targetKind(kind),
      id,
      runId,
    );
  }
}
