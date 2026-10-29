import { Injectable, Inject } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { queryRows } from '../../database/query.js';
import { requireFound } from '../../common/errors/domain-error.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
} from '../queries/schedule-access.js';
import { readProjectCalendar } from '../queries/read-project-calendar.js';
import { readGantt } from '../queries/read-gantt.js';
import { changeProjectPlanning } from './change-project-planning.js';
import { changeProjectCalendar } from './change-project-calendar.js';
import { restoreScheduleOverride } from './restore-schedule-override.js';
import type {
  ChangePlanningDto,
  ChangeCalendarDto,
  ScheduleGanttDto,
  ScheduleOverrideListDto,
  RestoreScheduleOverrideDto,
} from '../dtos/schedule-planning.dto.js';

@Injectable()
export class SchedulePlanningService {
  constructor(@Inject(Database) private readonly database: Database) {}

  planning(projectId: string, userId: string, input: ChangePlanningDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return changeProjectPlanning(manager, projectId, userId, input);
    });
  }

  calendar(projectId: string, userId: string, input: ChangeCalendarDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return changeProjectCalendar(manager, projectId, userId, input);
    });
  }

  currentCalendar(projectId: string, userId: string) {
    return this.database.transaction((manager) =>
      readProjectCalendar(manager, projectId, userId),
    );
  }

  getGantt(projectId: string, userId: string, input: ScheduleGanttDto) {
    return this.database.transaction((manager) =>
      readGantt(manager, projectId, userId, input),
    );
  }

  getScheduleRun(projectId: string, userId: string, runId: string) {
    return this.database.transaction(async (manager) => {
      await requireScheduleAdmin(manager, projectId, userId);
      return requireFound(
        (
          await queryRows(
            manager,
            `select id,project_id as "projectId",input_revision as "inputRevision",actor_user_id as "actorUserId",trigger,algorithm_version as "algorithmVersion",status,input_snapshot as "inputSnapshot",summary,errors,started_at as "startedAt",finished_at as "finishedAt",created_at as "createdAt" from task_schedule_calculation_runs_uuid_rows where id=$1 and project_id=$2`,
            [runId, projectId],
          )
        )[0],
      );
    });
  }

  listScheduleOverrides(
    projectId: string,
    userId: string,
    input: ScheduleOverrideListDto,
  ) {
    return this.database.transaction(async (manager) => {
      if (input.taskId)
        await scheduleTargetAccess(
          manager,
          projectId,
          'task',
          input.taskId,
          userId,
        );
      else await requireScheduleAdmin(manager, projectId, userId);
      return queryRows(
        manager,
        `select id,workspace_id as "workspaceId",project_id as "projectId",actor_user_id as "actorUserId",event_type as "eventType",resource_type as "resourceType",resource_id as "resourceId",visibility,task_id as "taskId","before","after",metadata,created_at as "createdAt" from audit_events_uuid_rows where project_id=$1 and event_type='SCHEDULE_OVERRIDE' and ($2::uuid is null or task_id=$2) order by created_at desc,id limit $3 offset $4`,
        [projectId, input.taskId ?? null, input.limit, input.offset],
      );
    });
  }

  restoreScheduleOverride(
    projectId: string,
    userId: string,
    eventId: string,
    input: RestoreScheduleOverrideDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return restoreScheduleOverride(
        manager,
        projectId,
        userId,
        eventId,
        input,
      );
    });
  }
}
