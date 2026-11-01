import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { changeRequestRead } from '../queries/relation-reads.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import type { EntityManager } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { ChangeRequestReview } from '../entities/change-request-review.entity.js';
import { ChangeRequestThreadMessage } from '../entities/change-request-thread-message.entity.js';
import { getChangeRequestAccess, requestResponse } from '../queries/access.js';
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
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import { assignReviewer, copyActiveReviewers } from './review-assignments.js';
import type { ChangeRequestActionDto } from '../dtos/change-request.dto.js';

function validateAction(input: ChangeRequestActionDto): void {
  if (input.action === 'REVIEW' && input.decision === 'CANCELLED')
    throw new DomainError('INVALID_REQUEST_DECISION', 400);
  if (input.reviewerUserId !== undefined && input.action !== 'ASSIGN_REVIEWER')
    throw new DomainError('UNEXPECTED_REVIEWER', 400);
  if (
    input.decision !== undefined &&
    !['REVIEW', 'RESOLVE'].includes(input.action)
  )
    throw new DomainError('UNEXPECTED_DECISION', 400);
  if (input.proposedChanges !== undefined && input.action !== 'SUBMIT_REVISION')
    throw new DomainError('UNEXPECTED_PROPOSED_CHANGES', 400);
}

export async function applyChangeRequestAction(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  userId: string,
  input: ChangeRequestActionDto,
) {
  validateAction(input);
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
    taskId: requireFound(before.task).id,
    operationName: `CHANGE_REQUEST_${input.action}`,
    scope: 'TASK' as const,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = { requestId, ...input };
  const previous = await findSavedRequestResult(manager, scope, payload);
  if (previous !== undefined) return previous;
  assertRevision(before.revision, input.expectedRevision);
  const nextStatus = transitionChangeRequest(
    before.status as RequestStatus,
    input.action,
    access.relationships,
    input.decision,
  );
  const updates: {
    status: string;
    revision: number;
    updatedAt: Date;
    escalatedTo?: { pkid: number };
    resolution?: string | null;
    resolvedBy?: { pkid: number } | null;
    resolvedAt?: Date | null;
    reviewRound?: number;
    proposedChanges?: string;
  } = {
    status: nextStatus,
    revision: before.revision + 1,
    updatedAt: new Date(),
  };
  if (input.action === 'ASSIGN_REVIEWER')
    await assignReviewer(
      manager,
      projectId,
      requestId,
      before.reviewRound,
      requireFound(input.reviewerUserId),
    );
  if (input.action === 'REVIEW') {
    const review = requireFound(access.review);
    if (review.decision) throw new DomainError('REVIEW_ALREADY_DECIDED');
    await manager.update(
      ChangeRequestReview,
      { id: review.id },
      { decision: input.decision, reason: input.reason, decidedAt: new Date() },
    );
  }
  if (input.action === 'ESCALATE') {
    if (!access.parent) throw new DomainError('ROOT_REQUEST_CANNOT_ESCALATE');
    await requireProjectAccess(
      manager,
      projectId,
      requireFound(access.parent.reportee).id,
    );
    updates.escalatedTo = {
      pkid: (
        await resolveUser(manager, requireFound(access.parent.reportee).id)
      ).pkid,
    };
  }
  if (input.action === 'RESOLVE') {
    updates.resolution = input.reason;
    updates.resolvedBy = { pkid: (await resolveUser(manager, userId)).pkid };
    updates.resolvedAt = new Date();
  }
  if (input.action === 'REOPEN' || input.action === 'SUBMIT_REVISION') {
    updates.resolution = null;
    updates.resolvedBy = null;
    updates.resolvedAt = null;
    updates.reviewRound = before.reviewRound + 1;
    await copyActiveReviewers(
      manager,
      projectId,
      requestId,
      before.reviewRound,
    );
    if (input.action === 'SUBMIT_REVISION')
      updates.proposedChanges = requireFound(input.proposedChanges);
  }
  await manager.update(ChangeRequest, { id: requestId }, updates);
  const after = requireFound(
    await manager.findOne(ChangeRequest, {
      ...changeRequestRead,
      where: { id: requestId },
    }),
  );
  await manager.insert(ChangeRequestThreadMessage, {
    project: { pkid: (await resolveProject(manager, projectId)).pkid },
    changeRequest: { pkid: access.request.pkid },
    author: { pkid: (await resolveUser(manager, userId)).pkid },
    body: `${input.action}: ${input.reason}`,
  });
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    workspaceId: access.project.workspaceId,
    projectId,
    taskId: requireFound(before.task).id,
    eventType: `CHANGE_REQUEST_${input.action}`,
    resourceType: 'CHANGE_REQUEST',
    resourceId: requestId,
    before: requestResponse(before),
    after: requestResponse(after),
    metadata: { reason: input.reason },
  });
  const result = {
    requestId,
    status: nextStatus,
    revision: after.revision,
    reviewRound: after.reviewRound,
  };
  await saveRequestResult(manager, scope, payload, result);
  return result;
}
