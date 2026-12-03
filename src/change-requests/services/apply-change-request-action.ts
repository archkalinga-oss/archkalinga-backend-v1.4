import { advanceRequestRoute } from '../rules/advance-request-route.js';
import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { ChangeRequestThreadMessage } from '../entities/change-request-thread-message.entity.js';
import { getChangeRequestAccess, requestResponse } from '../queries/access.js';
import { routeTask } from '../queries/request-route.js';
import { changeRequestRead } from '../queries/relation-reads.js';
import {
  transitionChangeRequest,
  type RequestStatus,
} from '../workflows/change-request.workflow.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../common/request-deduplication/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import type { ChangeRequestActionDto } from '../dtos/change-request.dto.js';

export async function applyChangeRequestAction(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  userId: string,
  input: ChangeRequestActionDto,
) {
  const access = await getChangeRequestAccess(
    manager,
    projectId,
    requestId,
    userId,
  );
  const before = access.request;
  const scope = {
    projectId,
    actorUserId: userId,
    taskId: access.task.id,
    operationName: `CHANGE_REQUEST_${input.action}`,
    scope: 'TASK' as const,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = { requestId, ...input };
  const previous = await findSavedRequestResult(manager, scope, payload);
  if (previous !== undefined) return previous;
  assertRevision(before.revision, input.expectedRevision);
  if (
    ['PROPOSE_RESOLUTION', 'PASS_DOWN', 'ACCEPT'].includes(input.action) &&
    !access.relationships.workComplete
  )
    throw new DomainError('REQUEST_WORK_INCOMPLETE');
  const status = transitionChangeRequest(
    before.status as RequestStatus,
    input.action,
    access.relationships,
  );
  const { route, currentLevel } = advanceRequestRoute(
    before.route,
    before.currentLevel,
    input.action,
    access.next,
    access.currentTask?.reportee?.id,
  );
  const nextUser =
    route[currentLevel]?.userId ?? requireFound(before.createdBy).id;
  const liveNext = route[currentLevel]
    ? await routeTask(manager, projectId, route[currentLevel]!.taskId)
    : null;
  if (!['ACCEPT', 'CLOSE'].includes(input.action))
    await requireProjectAccess(
      manager,
      projectId,
      liveNext ? requireFound(liveNext.reportee).id : nextUser,
    );
  const user = await resolveUser(manager, userId);
  await manager.update(
    ChangeRequest,
    { id: requestId },
    {
      route,
      currentLevel,
      status,
      revision: before.revision + 1,
      updatedAt: new Date(),
      ...(input.action === 'PROPOSE_RESOLUTION' || input.action === 'PASS_DOWN'
        ? { resolution: input.reason, resolvedBy: { pkid: user.pkid } }
        : {}),
      ...(input.action === 'ACCEPT' ? { resolvedAt: new Date() } : {}),
      ...(input.action === 'REQUIRE_WORK' ? { workRequired: true } : {}),
      ...(input.action === 'CLOSE' ? { closureReason: input.reason } : {}),
      ...(input.action === 'REOPEN'
        ? {
            resolution: null,
            resolvedBy: null,
            resolvedAt: null,
            closureReason: null,
          }
        : {}),
    },
  );
  const after = await manager.findOneOrFail(ChangeRequest, {
    ...changeRequestRead,
    where: { id: requestId },
  });
  await manager.insert(ChangeRequestThreadMessage, {
    project: { pkid: requireFound(before.project).pkid },
    changeRequest: { pkid: before.pkid },
    author: { pkid: user.pkid },
    body: `${input.action}: ${input.reason}`,
  });
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    workspaceId: access.project.workspaceId,
    projectId,
    taskId: access.task.id,
    eventType: `CHANGE_REQUEST_${input.action}`,
    resourceType: 'CHANGE_REQUEST',
    resourceId: requestId,
    before: requestResponse(before),
    after: requestResponse(after),
    metadata: {
      reason: input.reason,
      recipientUserId:
        input.action === 'ACCEPT'
          ? before.route[0]?.userId
          : liveNext
            ? requireFound(liveNext.reportee).id
            : nextUser,
    },
  });
  const result = {
    requestId,
    status,
    revision: after.revision,
    currentResponsibleUserId: nextUser,
    currentLevel,
  };
  await saveRequestResult(manager, scope, payload, result);
  return result;
}
