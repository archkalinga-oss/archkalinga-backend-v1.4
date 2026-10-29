import { lockIdentity } from '../../database/locks.js';
import { Injectable } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { lockProject, queryRows } from '../../database/query.js';
import {
  requireTaskAccess,
  hasPermission,
} from '../../tasks/queries/access.js';
import { requireFound } from '../../common/errors/domain-error.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
  type TargetKind,
} from '../queries/schedule-access.js';
import { recalculateProject } from './recalculate-project.js';
import {
  changeScheduleInputs,
  addDependency,
  deleteDependency,
} from './schedule-inputs.js';
import {
  assertRevision,
  findSavedRequestResult,
  saveRequestResult,
} from '../../request-retries/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import type {
  ScheduleOverrideDto,
  AddDependencyDto,
  ScheduleRevisionDto,
} from '../dtos/scheduling.dto.js';
import type { ListQueryDto } from '../../common/http/dtos/list-query.dto.js';

@Injectable()
export class SchedulingService {
  constructor(private readonly database: Database) {}

  changeScheduleInputs(
    projectId: string,
    userId: string,
    kind: TargetKind,
    id: string,
    input: ScheduleOverrideDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return changeScheduleInputs(manager, projectId, userId, kind, id, input);
    });
  }

  addDependency(
    projectId: string,
    userId: string,
    kind: TargetKind,
    input: AddDependencyDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return addDependency(manager, projectId, userId, kind, input);
    });
  }

  deleteDependency(
    projectId: string,
    userId: string,
    kind: TargetKind,
    id: string,
    input: ScheduleRevisionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return deleteDependency(manager, projectId, userId, kind, id, input);
    });
  }

  recalculateSchedule(
    projectId: string,
    userId: string,
    input: ScheduleRevisionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      await requireScheduleAdmin(manager, projectId, userId);
      const scope = {
        projectId,
        actorUserId: userId,
        operationName: 'RECALCULATE_SCHEDULE',
        scope: 'PROJECT' as const,
        idempotencyKey: input.idempotencyKey,
      };
      const replay = await findSavedRequestResult(manager, scope, input);
      if (replay !== undefined) return replay;
      const project = requireFound(
        (
          await queryRows<{ schedule_input_revision: number }>(
            manager,
            'select schedule_input_revision from projects_uuid_rows where id=$1',
            [projectId],
          )
        )[0],
      );
      assertRevision(project.schedule_input_revision, input.expectedRevision);
      const result = await recalculateProject(
        manager,
        projectId,
        userId,
        'EXPLICIT_RECALCULATION',
      );
      await recordActivityAndQueueDelivery(manager, {
        projectId,
        actorUserId: userId,
        eventType: 'SCHEDULE_RECALCULATED',
        resourceType: 'PROJECT',
        resourceId: projectId,
        visibility: 'PROJECT',
        metadata: result,
      });
      await saveRequestResult(manager, scope, input, result);
      return result;
    });
  }

  listScheduleRuns(projectId: string, userId: string, page: ListQueryDto) {
    return this.database.transaction(async (manager) => {
      await requireScheduleAdmin(manager, projectId, userId);
      return queryRows(
        manager,
        'select id,input_revision as "inputRevision",trigger,algorithm_version as "algorithmVersion",status,finished_at as "finishedAt" from task_schedule_calculation_runs_uuid_rows where project_id=$1 order by input_revision desc limit $2 offset $3',
        [projectId, page.limit, page.offset],
      );
    });
  }

  getScheduleResult(
    projectId: string,
    userId: string,
    kind: TargetKind,
    id: string,
    runId?: string,
  ) {
    return this.database.transaction(async (manager) => {
      const access =
        runId && kind === 'task'
          ? await requireTaskAccess(manager, projectId, id, userId, {
              includeDeletedTask: true,
            })
          : await scheduleTargetAccess(manager, projectId, kind, id, userId);
      const row = (
        await queryRows<Record<string, unknown>>(
          manager,
          `select r.*,r.early_start_date::text as early_start_date,r.early_finish_date::text as early_finish_date,r.late_start_date::text as late_start_date,r.late_finish_date::text as late_finish_date from schedule_results_uuid_rows r join projects_uuid_rows p on p.id=r.project_id where r.project_id=$1 and r.${kind === 'task' ? 'task_id' : 'checklist_entry_id'}=$2 and r.run_id=coalesce($3::uuid,p.current_schedule_run_id)`,
          [projectId, id, runId ?? null],
        )
      )[0];
      if (!row) return null;
      const { checklist_entry_id, explanation, ...details } = row;
      return {
        ...Object.fromEntries(
          Object.entries(details).map(([key, value]) => [
            key.replace(/_([a-z])/g, (_match: string, letter: string) =>
              letter.toUpperCase(),
            ),
            value,
          ]),
        ),
        checklistItemId: checklist_entry_id,
        explanation: hasPermission(access.project.permissions, 'tasks.read_all')
          ? explanation
          : { drivingDependenciesRestricted: true },
      };
    });
  }
}
