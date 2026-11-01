import { Inject, Injectable } from '@nestjs/common';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Database } from '../../../database/database.js';
import { queryRows } from '../../../database/query.js';
import { lockActorAndProject } from '../../helpers/transactions/lock-actor-and-project.js';
import type { SchedulePlanningOperations } from '../../interfaces/providers/schedule-planning.js';
import { SCHEDULE_PLANNING } from '../../providers/scheduling/schedule-planning.provider.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
} from '../../queries/scheduling/schedule-access.js';

import type {
  ChangeCalendarDto,
  ChangePlanningDto,
  RestoreScheduleOverrideDto,
  ScheduleGanttDto,
  ScheduleOverrideListDto,
} from '../../dtos/scheduling/schedule-planning.dto.js';

@Injectable()
export class SchedulePlanningService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(SCHEDULE_PLANNING)
    private readonly schedulePlanning: SchedulePlanningOperations,
  ) {}

  planning(projectId: string, userId: string, input: ChangePlanningDto) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.schedulePlanning.changeProjectPlanning(
        manager,
        projectId,
        userId,
        input,
      );
    });
  }

  calendar(projectId: string, userId: string, input: ChangeCalendarDto) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.schedulePlanning.changeProjectCalendar(
        manager,
        projectId,
        userId,
        input,
      );
    });
  }

  currentCalendar(projectId: string, userId: string) {
    return this.database.transaction((manager) =>
      this.schedulePlanning.readProjectCalendar(manager, projectId, userId),
    );
  }

  getGantt(projectId: string, userId: string, input: ScheduleGanttDto) {
    return this.database.transaction((manager) =>
      this.schedulePlanning.readGantt(manager, projectId, userId, input),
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
      await lockActorAndProject(manager, projectId, userId);
      return this.schedulePlanning.restoreScheduleOverride(
        manager,
        projectId,
        userId,
        eventId,
        input,
      );
    });
  }
}
