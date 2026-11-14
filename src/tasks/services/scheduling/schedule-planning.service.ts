import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { readGantt } from '../../queries/scheduling/read-gantt.js';
import { readProjectCalendar } from '../../queries/scheduling/read-project-calendar.js';
import {
  listScheduleOverrides,
  readScheduleRun,
} from '../../queries/scheduling/read-schedule-history.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
} from '../../queries/scheduling/schedule-access.js';
import { lockActorAndProject } from '../shared/lock-actor-and-project.js';
import { changeProjectCalendar } from './change-project-calendar.js';
import { changeProjectPlanning } from './change-project-planning.js';
import { restoreScheduleOverride } from './restore-schedule-override.js';

import type {
  ChangeCalendarDto,
  ChangePlanningDto,
  RestoreScheduleOverrideDto,
  ScheduleGanttDto,
  ScheduleOverrideListDto,
} from '../../dtos/scheduling/schedule-planning.dto.js';

@Injectable()
export class SchedulePlanningService {
  constructor(private readonly database: Database) {}

  planning(
    projectId: string,
    userId: string,
    changePlanningDto: ChangePlanningDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return changeProjectPlanning(
        manager,
        projectId,
        userId,
        changePlanningDto,
      );
    });
  }

  calendar(
    projectId: string,
    userId: string,
    changeCalendarDto: ChangeCalendarDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return changeProjectCalendar(
        manager,
        projectId,
        userId,
        changeCalendarDto,
      );
    });
  }

  currentCalendar(projectId: string, userId: string) {
    return this.database.transaction((manager) =>
      readProjectCalendar(manager, projectId, userId),
    );
  }

  getGantt(
    projectId: string,
    userId: string,
    scheduleGanttDto: ScheduleGanttDto,
  ) {
    return this.database.transaction((manager) =>
      readGantt(manager, projectId, userId, scheduleGanttDto),
    );
  }

  getScheduleRun(projectId: string, userId: string, runId: string) {
    return this.database.transaction(async (manager) => {
      await requireScheduleAdmin(manager, projectId, userId);
      return readScheduleRun(manager, projectId, runId);
    });
  }

  listScheduleOverrides(
    projectId: string,
    userId: string,
    scheduleOverrideListDto: ScheduleOverrideListDto,
  ) {
    return this.database.transaction(async (manager) => {
      if (scheduleOverrideListDto.taskId)
        await scheduleTargetAccess(
          manager,
          projectId,
          'task',
          scheduleOverrideListDto.taskId,
          userId,
        );
      else await requireScheduleAdmin(manager, projectId, userId);
      return listScheduleOverrides(manager, projectId, scheduleOverrideListDto);
    });
  }

  restoreScheduleOverride(
    projectId: string,
    userId: string,
    eventId: string,
    restoreScheduleOverrideDto: RestoreScheduleOverrideDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return restoreScheduleOverride(
        manager,
        projectId,
        userId,
        eventId,
        restoreScheduleOverrideDto,
      );
    });
  }
}
