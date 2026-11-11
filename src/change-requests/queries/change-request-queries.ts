import { changeRequestRead } from './relation-reads.js';
import { changeRequestDocumentRead } from './relation-reads.js';
import { changeRequestReviewRead } from './relation-reads.js';
import { changeRequestThreadMessageRead } from './relation-reads.js';
import { requireFound } from '../../common/errors/domain-error.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { In, type EntityManager } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { ChangeRequestDocument } from '../entities/change-request-document.entity.js';
import { ChangeRequestReview } from '../entities/change-request-review.entity.js';
import { ChangeRequestThreadMessage } from '../entities/change-request-thread-message.entity.js';
import { ChangeRequestMessageAttachment } from '../entities/change-request-message-attachment.entity.js';
import { getChangeRequestAccess, requestResponse } from './access.js';
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import {
  canApplyRequestAction,
  type RequestStatus,
} from '../workflows/change-request.workflow.js';
import type { ChangeRequestListDto } from '../dtos/change-request.dto.js';

export async function getChangeRequest(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const access = await getChangeRequestAccess(manager, projectId, id, userId);
  const documents = await manager.find(ChangeRequestDocument, {
    ...changeRequestDocumentRead,
    where: { changeRequest: { id: id } },
    select: { document: { id: true } },
  });
  const reviews = await manager.find(ChangeRequestReview, {
    ...changeRequestReviewRead,

    where: { changeRequest: { id: id } },
    order: { reviewRound: 'ASC', createdAt: 'ASC' },
  });
  const status = access.request.status as RequestStatus;
  const actor = access.relationships;
  return {
    ...requestResponse(access.request),
    documents: documents.map((row) => ({
      documentId: requireFound(row.document).id,
    })),
    reviews: reviews.map((review) => ({
      id: review.id,
      projectId: requireFound(review.project).id,
      changeRequestId: requireFound(review.changeRequest).id,
      reviewerUserId: requireFound(review.reviewer).id,
      reviewRound: review.reviewRound,
      decision: review.decision,
      reason: review.reason,
      decidedAt: review.decidedAt,
      createdAt: review.createdAt,
    })),
    capabilities: {
      resolve: canApplyRequestAction(status, 'RESOLVE', actor, 'APPROVED'),
      reopen: canApplyRequestAction(status, 'REOPEN', actor),
      review: canApplyRequestAction(status, 'REVIEW', actor),
      escalate:
        Boolean(access.parent) &&
        canApplyRequestAction(status, 'ESCALATE', actor),
    },
  };
}

export async function listChangeRequests(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: ChangeRequestListDto,
) {
  await requireProjectAccess(manager, projectId, userId);
  const project = await resolveProject(manager, projectId);
  const user = await resolveUser(manager, userId);
  const query = manager
    .createQueryBuilder(ChangeRequest, 'request')
    .setFindOptions(changeRequestRead)
    .where('request.project_pkid=:projectPkid', { projectPkid: project.pkid })
    .andWhere(
      `exists(select 1 from tasks task where task.pkid=request.task_pkid and task.deleted_at is null and(
 task.reportee_user_pkid=:userPkid or exists(select 1 from task_assignees a where a.status='ACCEPTED' and a.task_pkid=task.pkid and a.user_pkid=:userPkid)
 or exists(select 1 from change_request_reviews review where review.change_request_pkid=request.pkid and review.review_round=request.review_round and review.reviewer_user_pkid=:userPkid)
 or(request.escalated_to_user_pkid is not null and exists(select 1 from tasks parent where parent.pkid=task.parent_task_pkid and parent.deleted_at is null and parent.reportee_user_pkid=:userPkid))))`,
      { userPkid: user.pkid },
    );
  if (input.taskId)
    query.andWhere(
      'request.task_pkid=(select pkid from tasks where id=:taskId and project_pkid=:projectPkid)',
      { taskId: input.taskId, projectPkid: project.pkid },
    );
  if (input.status)
    query.andWhere('request.status=:status', { status: input.status });
  if (input.search)
    query.andWhere("request.title ilike :search escape '\\'", {
      search: `%${input.search.replace(/[\\%_]/g, '\\$&')}%`,
    });
  const sort = {
    createdAt: 'request.createdAt',
    updatedAt: 'request.updatedAt',
    title: 'request.title',
  }[input.sortBy];
  const rows = await query
    .orderBy(sort, input.sortOrder === 'asc' ? 'ASC' : 'DESC')
    .addOrderBy('request.id', 'ASC')
    .skip(input.offset)
    .take(input.limit + 1)
    .getMany();
  return {
    items: rows.slice(0, input.limit).map(requestResponse),
    hasMore: rows.length > input.limit,
  };
}

export async function listChangeRequestMessages(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
  input: ChangeRequestListDto,
) {
  await getChangeRequestAccess(manager, projectId, id, userId);
  const messages = await manager.find(ChangeRequestThreadMessage, {
    ...changeRequestThreadMessageRead,

    where: { changeRequest: { id: id } },
    order: { createdAt: 'ASC', id: 'ASC' },
    skip: input.offset,
    take: input.limit,
  });
  if (!messages.length) return [];
  const files = await manager.find(ChangeRequestMessageAttachment, {
    where: {
      message: { id: In(messages.map((message) => message.id)) },
      project: { id: projectId },
    },
    relations: { message: true },
    select: {
      pkid: true,
      id: true,
      fileName: true,
      contentType: true,
      byteSize: true,
      tombstonedAt: true,
      message: { pkid: true, id: true },
    },
  });
  const byMessage = new Map<string, typeof files>();
  for (const file of files) {
    const messageId = requireFound(file.message).id;
    const attachments = byMessage.get(messageId) ?? [];
    attachments.push(file);
    byMessage.set(messageId, attachments);
  }
  return messages.map((message) => ({
    id: message.id,
    projectId: requireFound(message.project).id,
    changeRequestId: requireFound(message.changeRequest).id,
    authorUserId: requireFound(message.author).id,
    deletedAt: message.deletedAt,
    revision: message.revision,
    updatedAt: message.updatedAt,
    createdAt: message.createdAt,
    body: message.deletedAt ? null : message.body,
    attachments: (byMessage.get(message.id) ?? []).map((file) => ({
      id: file.id,
      fileName: file.fileName,
      contentType: file.contentType,
      byteSize: Number(file.byteSize),
      tombstonedAt: file.tombstonedAt,
    })),
  }));
}

export async function getChangeRequestImpactMap(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const request = await getChangeRequest(manager, projectId, id, userId);
  const nodes = [
    { id: request.id, kind: 'change_request', title: request.title },
    { id: request.taskId, kind: 'task', title: null },
    ...request.documents.map((document) => ({
      id: document.documentId,
      kind: 'document',
      title: null,
    })),
    ...(request.checklistItemId
      ? [{ id: request.checklistItemId, kind: 'checklist', title: null }]
      : []),
  ];
  return {
    nodes,
    edges: nodes
      .filter((node) => node.id !== id)
      .map((node) => ({
        from: id,
        to: node.id,
        relationship: node.kind === 'task' ? 'BELONGS_TO' : 'AFFECTS',
      })),
    impact: {
      type: request.impactType,
      priority: request.priority,
      cost: request.costImpact,
      timeDays: request.timeImpactDays,
      proposedChanges: request.proposedChanges,
    },
  };
}
