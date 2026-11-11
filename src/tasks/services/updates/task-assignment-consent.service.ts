import { requireAssignmentOfferContext } from '../../queries/shared/require-assignment-offer-context.js';
import { decideTaskAssignment } from '../../rules/task-assignment-transitions.js';
import { IsNull } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import {
  requireProjectAccess,
  requireTaskAccess,
  requireManager,
} from '../../queries/shared/access.js';
import { withTaskActorTransaction } from '../../helpers/transactions/with-task-actor-transaction.js';
import type {
  TaskAssignmentDecisionDto,
  TaskAssignmentListDto,
} from '../../dtos/updates/task-assignment-decision.dto.js';

@Injectable()
export class TaskAssignmentConsentService {
  constructor(private readonly database: Database) {}

  list(projectId: string, userId: string, input: TaskAssignmentListDto) {
    return withTaskActorTransaction(
      this.database,
      projectId,
      userId,
      async (manager) => {
        if (input.taskId) {
          await requireProjectAccess(manager, projectId, userId);
          requireManager(
            await requireTaskAccess(manager, projectId, input.taskId, userId),
          );
        } else await requireAssignmentOfferContext(manager, projectId, userId);
        const rows = await manager.find(TaskAssignee, {
          where: {
            project: { id: projectId },
            task: {
              ...(input.taskId ? { id: input.taskId } : {}),
              deletedAt: IsNull(),
            },
            ...(input.taskId
              ? {}
              : { user: { id: userId }, status: 'PENDING' as const }),
          },
          relations: { task: true, user: true },
          select: {
            task: { id: true, pkid: true, title: true },
            user: { id: true, pkid: true, displayName: true },
          },
          order: { createdAt: 'ASC', id: 'ASC' },
          skip: input.offset,
          take: input.limit + 1,
        });
        return {
          items: rows.slice(0, input.limit).map((row) => ({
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
            rows.length > input.limit ? input.offset + input.limit : null,
        };
      },
    );
  }

  decide(
    projectId: string,
    taskId: string,
    userId: string,
    input: TaskAssignmentDecisionDto,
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
        if (input.decision === 'ACCEPT') {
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
          idempotencyKey: input.idempotencyKey,
        };
        const saved = await findSavedRequestResult(manager, scope, input);
        if (saved !== undefined) {
          if (row.revision !== input.expectedRevision + 1)
            throw new DomainError('STALE_REVISION', 409);
          return saved;
        }
        assertRevision(row.revision, input.expectedRevision);
        const status = decideTaskAssignment(row.status, input.decision);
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
        await saveRequestResult(manager, scope, input, result);
        return result;
      },
    );
  }
}
