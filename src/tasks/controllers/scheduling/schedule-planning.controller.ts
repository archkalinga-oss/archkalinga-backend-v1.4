import {
  Body,
  Controller,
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
import { SessionGuard } from '../../../users/guards/session.guard.js';
import {
  ChangeCalendarDto,
  ChangePlanningDto,
  RestoreScheduleOverrideDto,
  ScheduleGanttDto,
  ScheduleOverrideListDto,
} from '../../dtos/scheduling/schedule-planning.dto.js';
import { ScheduleRevisionDto } from '../../dtos/scheduling/scheduling.dto.js';
import { SchedulePlanningService } from '../../services/scheduling/schedule-planning.service.js';
import { SchedulingService } from '../../services/scheduling/scheduling.service.js';

@Controller('projects/:projectId/schedule')
@UseGuards(SessionGuard)
export class SchedulePlanningController {
  constructor(
    private readonly schedulePlanningService: SchedulePlanningService,
    private readonly schedulingService: SchedulingService,
  ) {}

  @ApiOperation({ operationId: 'SchedulePlanningController_planning' })
  @Put('planning')
  planning(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() changePlanningDto: ChangePlanningDto,
  ) {
    return this.schedulePlanningService.planning(
      projectId,
      request.userId,
      changePlanningDto,
    );
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_currentCalendar' })
  @Get('calendar')
  currentCalendar(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
  ) {
    return this.schedulePlanningService.currentCalendar(
      projectId,
      request.userId,
    );
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_calendar' })
  @Put('calendar')
  calendar(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() changeCalendarDto: ChangeCalendarDto,
  ) {
    return this.schedulePlanningService.calendar(
      projectId,
      request.userId,
      changeCalendarDto,
    );
  }

  @ApiOperation({ operationId: 'SchedulePlanningController_calculate' })
  @Post('runs')
  calculate(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Body() scheduleRevisionDto: ScheduleRevisionDto,
  ) {
    return this.schedulingService.recalculateSchedule(
      projectId,
      request.userId,
      scheduleRevisionDto,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_run' })
  @Get('runs/:runId')
  getScheduleRun(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Req() request: { userId: string },
  ) {
    return this.schedulePlanningService.getScheduleRun(
      projectId,
      request.userId,
      runId,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_gantt' })
  @Get('gantt')
  getGantt(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() scheduleGanttDto: ScheduleGanttDto,
  ) {
    return this.schedulePlanningService.getGantt(
      projectId,
      request.userId,
      scheduleGanttDto,
    );
  }

  @ApiOperation({ operationId: 'SchedulingController_overrides' })
  @Get('overrides')
  listScheduleOverrides(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: { userId: string },
    @Query() scheduleOverrideListDto: ScheduleOverrideListDto,
  ) {
    return this.schedulePlanningService.listScheduleOverrides(
      projectId,
      request.userId,
      scheduleOverrideListDto,
    );
  }

  @ApiOperation({ operationId: 'ScheduleItemsController_restore' })
  @Post('overrides/:eventId/restore')
  restoreScheduleOverride(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Req() request: { userId: string },
    @Body() restoreScheduleOverrideDto: RestoreScheduleOverrideDto,
  ) {
    return this.schedulePlanningService.restoreScheduleOverride(
      projectId,
      request.userId,
      eventId,
      restoreScheduleOverrideDto,
    );
  }
}
