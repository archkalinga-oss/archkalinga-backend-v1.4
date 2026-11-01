import { Inject, Injectable } from '@nestjs/common';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { Database } from '../../../database/database.js';
import { queryRows } from '../../../database/query.js';
import { readProjectScheduleRevision } from '../../helpers/scheduling/read-project-schedule-revision.js';
import { scheduleResultResponse } from '../../helpers/scheduling/schedule-result-response.js';
import { lockActorAndProject } from '../../helpers/transactions/lock-actor-and-project.js';
import type { ScheduleCalculationsOperations } from '../../interfaces/providers/schedule-calculations.js';
import type { ScheduleInputsOperations } from '../../interfaces/providers/schedule-inputs.js';
import { SCHEDULE_CALCULATIONS } from '../../providers/scheduling/schedule-calculations.provider.js';
import { SCHEDULE_INPUTS } from '../../providers/scheduling/schedule-inputs.provider.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
  type TargetKind,
} from '../../queries/scheduling/schedule-access.js';
import {
  hasPermission,
  requireTaskAccess,
} from '../../queries/shared/access.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { ListQueryDto } from '../../../common/http/dtos/list-query.dto.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import type {
  AddDependencyDto,
  ScheduleOverrideDto,
  ScheduleRevisionDto,
} from '../../dtos/scheduling/scheduling.dto.js';

@Injectable()
export class SchedulingService {
  constructor(
    private readonly database: Database,
    @Inject(SCHEDULE_INPUTS)
    private readonly scheduleInputs: ScheduleInputsOperations,
    @Inject(SCHEDULE_CALCULATIONS)
    private readonly scheduleCalculations: ScheduleCalculationsOperations,
  ) {}

  changeScheduleInputs(
    projectId: string,
    userId: string,
    kind: TargetKind,
    id: string,
    input: ScheduleOverrideDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.scheduleInputs.changeScheduleInputs(
        manager,
        projectId,
        userId,
        kind,
        id,
        input,
      );
    });
  }

  addDependency(
    projectId: string,
    userId: string,
    kind: TargetKind,
    input: AddDependencyDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.scheduleInputs.addDependency(
        manager,
        projectId,
        userId,
        kind,
        input,
      );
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
      await lockActorAndProject(manager, projectId, userId);
      return this.scheduleInputs.deleteDependency(
        manager,
        projectId,
        userId,
        kind,
        id,
        input,
      );
    });
  }

  recalculateSchedule(
    projectId: string,
    userId: string,
    input: ScheduleRevisionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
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
      assertRevision(
        await readProjectScheduleRevision(manager, projectId),
        input.expectedRevision,
      );
      const result = await this.scheduleCalculations.recalculateProject(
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
      return scheduleResultResponse(
        row,
        hasPermission(access.project.permissions, 'tasks.read_all'),
      );
    });
  }
}
