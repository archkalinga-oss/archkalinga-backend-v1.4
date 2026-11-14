import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { Database } from '../../../database/database.js';
import type {
  TaskAssignmentDecisionDto,
  TaskAssignmentListDto,
} from '../../dtos/tasks/task-assignment-decision.dto.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import {
  requireManager,
  requireProjectAccess,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { requireAssignmentOfferContext } from '../../queries/shared/require-assignment-offer-context.js';
import { decideTaskAssignment } from '../../rules/tasks/task-assignment-transitions.js';
import { withTaskActorTransaction } from '../shared/with-task-actor-transaction.js';

@Injectable()
export class TaskAssignmentConsentService {
  constructor(private readonly database: Database) {}

  list(
    projectId: string,
    userId: string,
    taskAssignmentListDto: TaskAssignmentListDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      async (manager) => {
        if (taskAssignmentListDto.taskId) {
          await requireProjectAccess(manager, projectId, userId);
          requireManager(
            await requireTaskAccess(
              manager,
              projectId,
              taskAssignmentListDto.taskId,
              userId,
            ),
          );
        } else await requireAssignmentOfferContext(manager, projectId, userId);
        const rows = await manager.find(TaskAssignee, {
          where: {
            project: { id: projectId },
            task: {
              ...(taskAssignmentListDto.taskId
                ? { id: taskAssignmentListDto.taskId }
                : {}),
              deletedAt: IsNull(),
            },
            ...(taskAssignmentListDto.taskId
              ? {}
              : { user: { id: userId }, status: 'PENDING' as const }),
          },
          relations: { task: true, user: true },
          select: {
            task: { id: true, pkid: true, title: true },
            user: { id: true, pkid: true, displayName: true },
          },
          order: { createdAt: 'ASC', id: 'ASC' },
          skip: taskAssignmentListDto.offset,
          take: taskAssignmentListDto.limit + 1,
        });
        return {
          items: rows.slice(0, taskAssignmentListDto.limit).map((row) => ({
            id: row.id,
            userId: requireFound(row.user).id,
            displayName: requireFound(row.user).displayName,
            taskId: requireFound(row.task).id,
            title: requireFound(row.task).title,
            revision: row.revision,
            status: row.status,
            decidedAt: row.decidedAt?.toISOString() ?? null,
          })),
          nextOffset:
            rows.length > taskAssignmentListDto.limit
              ? taskAssignmentListDto.offset + taskAssignmentListDto.limit
              : null,
        };
      },
    );
  }

  decide(
    projectId: string,
    taskId: string,
    userId: string,
    taskAssignmentDecisionDto: TaskAssignmentDecisionDto,
  ) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      async (manager) => {
        await requireAssignmentOfferContext(manager, projectId, userId);
        const row = requireFound(
          await manager.findOne(TaskAssignee, {
            where: {
              project: { id: projectId },
              task: { id: taskId },
              user: { id: userId },
            },
            relations: { task: true },
            select: { task: { id: true, pkid: true, deletedAt: true } },
          }),
        );
        if (row.task?.deletedAt) throw new DomainError('NOT_FOUND', 404);
        if (taskAssignmentDecisionDto.decision === 'ACCEPT') {
          try {
            await requireProjectAccess(manager, projectId, userId);
          } catch (error) {
            if (error instanceof DomainError && error.code === 'NOT_FOUND')
              throw new DomainError('ASSIGNEE_MEMBERSHIP_REQUIRED', 403);
            throw error;
          }
        }
        const scope = {
          projectId,
          taskId,
          actorUserId: userId,
          scope: 'TASK' as const,
          operationName: 'TASK_ASSIGNMENT_DECISION',
          idempotencyKey: taskAssignmentDecisionDto.idempotencyKey,
        };
        const saved = await findSavedRequestResult(
          manager,
          scope,
          taskAssignmentDecisionDto,
        );
        if (saved !== undefined) {
          if (row.revision !== taskAssignmentDecisionDto.expectedRevision + 1)
            throw new DomainError('STALE_REVISION', 409);
          return saved;
        }
        assertRevision(
          row.revision,
          taskAssignmentDecisionDto.expectedRevision,
        );
        const status = decideTaskAssignment(
          row.status,
          taskAssignmentDecisionDto.decision,
        );
        const decidedAt = new Date();
        await manager.update(
          TaskAssignee,
          { id: row.id },
          { status, decidedAt, revision: row.revision + 1 },
        );
        const result = {
          id: row.id,
          taskId,
          status,
          revision: row.revision + 1,
          decidedAt: decidedAt.toISOString(),
        };
        await recordActivityAndQueueDelivery(manager, {
          actorUserId: userId,
          projectId,
          taskId,
          eventType: `TASK_ASSIGNMENT_${status}`,
          resourceType: 'TASK_ASSIGNMENT',
          resourceId: row.id,
          after: result,
        });
        await saveRequestResult(
          manager,
          scope,
          taskAssignmentDecisionDto,
          result,
        );
        return result;
      },
    );
  }
}
