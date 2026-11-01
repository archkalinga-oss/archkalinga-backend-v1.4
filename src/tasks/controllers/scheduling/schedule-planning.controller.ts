import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { SchedulePlanningService } from '../../services/scheduling/schedule-planning.service.js';
import { SchedulingService } from '../../services/scheduling/scheduling.service.js';
import {
  ChangePlanningDto,
  ChangeCalendarDto,
  ScheduleGanttDto,
  ScheduleOverrideListDto,
  RestoreScheduleOverrideDto,
} from '../../dtos/scheduling/schedule-planning.dto.js';
import { ScheduleRevisionDto } from '../../dtos/scheduling/scheduling.dto.js';

@Controller('projects/:projectId/schedule')
@UseGuards(SessionGuard)
export class SchedulePlanningController {
  constructor(
    @Inject(SchedulePlanningService)
    private readonly service: SchedulePlanningService,
    @Inject(SchedulingService) private readonly scheduling: SchedulingService,
  ) {}

  @ApiOperation({ operationId: 'SchedulePlanningController_planning' })
  @Put('planning')
  planning(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() input: ChangePlanningDto,
  ) {
    return this.service.planning(projectId, request.userId, input);
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_currentCalendar' })
  @Get('calendar')
  currentCalendar(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
  ) {
    return this.service.currentCalendar(projectId, request.userId);
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_calendar' })
  @Put('calendar')
  calendar(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() input: ChangeCalendarDto,
  ) {
    return this.service.calendar(projectId, request.userId, input);
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_calculate' })
  @Post('runs')
  calculate(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() input: ScheduleRevisionDto,
  ) {
    return this.scheduling.recalculateSchedule(
      projectId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_run' })
  @Get('runs/:runId')
  getScheduleRun(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Req() request: { userId: string },
  ) {
    return this.service.getScheduleRun(projectId, request.userId, runId);
  }

  @ApiOperation({ operationId: 'SchedulingController_gantt' })
  @Get('gantt')
  getGantt(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() input: ScheduleGanttDto,
  ) {
    return this.service.getGantt(projectId, request.userId, input);
  }

  @ApiOperation({ operationId: 'SchedulingController_overrides' })
  @Get('overrides')
  listScheduleOverrides(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() input: ScheduleOverrideListDto,
  ) {
    return this.service.listScheduleOverrides(projectId, request.userId, input);
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_restore' })
  @Post('overrides/:eventId/restore')
  restoreScheduleOverride(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Req() request: { userId: string },
    @Body() input: RestoreScheduleOverrideDto,
  ) {
    return this.service.restoreScheduleOverride(
      projectId,
      request.userId,
      eventId,
      input,
    );
  }
}
