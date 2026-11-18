import { readScheduleCalendarSummary } from '../../queries/scheduling/schedule-calendar-summary.js';
import { scheduleWriteResponse } from './schedule-write-response.js';
import { Injectable } from '@nestjs/common';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { Database } from '../../../database/database.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { ScheduleResult } from '../../entities/schedule-result.entity.js';
import { readProjectScheduleRevision } from '../../queries/scheduling/read-project-schedule-revision.js';
import { listScheduleRuns } from '../../queries/scheduling/read-schedule-history.js';
import {
  requireScheduleAdmin,
  scheduleTargetAccess,
  type ScheduleTargetKind,
} from '../../queries/scheduling/schedule-access.js';
import {
  scheduleResultFields,
  scheduleResultRelations,
} from '../../queries/scheduling/schedule-result-fields.js';
import { scheduleResultResponse } from '../../queries/scheduling/schedule-result-response.js';
import {
  hasPermission,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { lockActorAndProject } from '../shared/lock-actor-and-project.js';
import { recalculateProject } from './recalculate-project.js';
import {
  addDependency,
  changeScheduleInputs,
  deleteDependency,
} from './schedule-inputs.js';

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
  constructor(private readonly database: Database) {}

  changeScheduleInputs(
    projectId: string,
    userId: string,
    kind: ScheduleTargetKind,
    id: string,
    scheduleOverrideDto: ScheduleOverrideDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return changeScheduleInputs(
        manager,
        projectId,
        userId,
        kind,
        id,
        scheduleOverrideDto,
      );
    });
  }

  addDependency(
    projectId: string,
    userId: string,
    kind: ScheduleTargetKind,
    addDependencyDto: AddDependencyDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return addDependency(manager, projectId, userId, kind, addDependencyDto);
    });
  }

  deleteDependency(
    projectId: string,
    userId: string,
    kind: ScheduleTargetKind,
    id: string,
    scheduleRevisionDto: ScheduleRevisionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return deleteDependency(
        manager,
        projectId,
        userId,
        kind,
        id,
        scheduleRevisionDto,
      );
    });
  }

  recalculateSchedule(
    projectId: string,
    userId: string,
    scheduleRevisionDto: ScheduleRevisionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await requireScheduleAdmin(manager, projectId, userId);
      const scope = {
        projectId,
        actorUserId: userId,
        operationName: 'RECALCULATE_SCHEDULE',
        scope: 'PROJECT' as const,
        idempotencyKey: scheduleRevisionDto.idempotencyKey,
      };
      const replay = await findSavedRequestResult(
        manager,
        scope,
        scheduleRevisionDto,
      );
      if (replay !== undefined)
        return scheduleWriteResponse(manager, projectId, replay, true);
      assertRevision(
        await readProjectScheduleRevision(manager, projectId),
        scheduleRevisionDto.expectedRevision,
      );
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
      await saveRequestResult(manager, scope, scheduleRevisionDto, result);
      return scheduleWriteResponse(manager, projectId, result, false);
    });
  }

  listScheduleRuns(projectId: string, userId: string, page: ListQueryDto) {
    return this.database.transaction(async (manager) => {
      await requireScheduleAdmin(manager, projectId, userId);
      return listScheduleRuns(manager, projectId, page);
    });
  }

  getScheduleResult(
    projectId: string,
    userId: string,
    kind: ScheduleTargetKind,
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
      const project = await manager.findOne(Project, {
        where: { id: projectId },
        relations: { currentScheduleRun: true },
        select: { currentScheduleRun: { pkid: true, id: true } },
      });
      const currentRunId = runId ?? project?.currentScheduleRun?.id;
      if (!currentRunId)
        return { status: 'NOT_CALCULATED', runId: null, calendar: null };
      const result = await manager.findOne(ScheduleResult, {
        ...scheduleResultRelations,
        where: {
          project: { id: projectId },
          run: { id: currentRunId },
          ...(kind === 'task' ? { task: { id } } : { checklistEntry: { id } }),
        },
      });
      const row = result ? scheduleResultFields(result) : null;
      const calendar = await readScheduleCalendarSummary(
        manager,
        projectId,
        currentRunId,
      );
      if (!row) return { status: 'NOT_IN_RUN', runId: currentRunId, calendar };
      return {
        ...scheduleResultResponse(
          row,
          hasPermission(access.project.permissions, 'tasks.read_all'),
        ),
        status: 'READY',
        calendar,
      };
    });
  }
}
