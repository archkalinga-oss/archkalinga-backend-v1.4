import { changeRequestRead } from './relation-reads.js';
import { changeRequestReviewRead } from './relation-reads.js';
import { type EntityManager } from 'typeorm';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { ChangeRequestReview } from '../entities/change-request-review.entity.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { TaskAssignee } from '../../tasks/entities/task-assignee.entity.js';
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { canReadRequest } from '../workflows/change-request.workflow.js';

export async function getChangeRequestAccess(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
) {
  const project = await requireProjectAccess(manager, projectId, userId);
  const request = requireFound(
    await manager.findOne(ChangeRequest, {
      ...changeRequestRead,
      where: { id, project: { id: projectId } },
    }),
  );
  const task = requireFound(
    await manager
      .createQueryBuilder(Task, 'task')
      .leftJoin('task.reportee', 'reportee')
      .addSelect(['reportee.id', 'reportee.pkid'])
      .leftJoin('task.parentTask', 'parentTask')
      .addSelect(['parentTask.id', 'parentTask.pkid'])
      .where(
        'task.id=:id and task.project_pkid=:projectPkid and task.deleted_at is null',
        {
          id: requireFound(request.task).id,
          projectPkid: requireFound(request.project).pkid,
        },
      )
      .getOne(),
  );
  const assignee = await manager.findOneBy(TaskAssignee, {
    status: 'ACCEPTED',
    task: { id: task.id },
    user: { id: userId },
  });
  const review = await manager.findOne(ChangeRequestReview, {
    ...changeRequestReviewRead,
    where: {
      changeRequest: { id: id },
      reviewer: { id: userId },
      reviewRound: request.reviewRound,
    },
  });
  const parent =
    (task.parentTask?.id ?? null)
      ? await manager
          .createQueryBuilder(Task, 'parent')
          .leftJoin('parent.reportee', 'parentReportee')
          .addSelect(['parentReportee.id', 'parentReportee.pkid'])
          .where(
            'parent.id=:id and parent.project_pkid=:projectPkid and parent.deleted_at is null',
            {
              id: task.parentTask?.id ?? null,
              projectPkid: requireFound(request.project).pkid,
            },
          )
          .getOne()
      : null;
  const relationships = {
    reportee: requireFound(task.reportee).id === userId,
    assignee: Boolean(assignee),
    reviewer: Boolean(review),
    escalatedReportee: Boolean(
      (request.escalatedTo?.id ?? null) && parent?.reportee?.id === userId,
    ),
  };
  if (!canReadRequest(relationships)) throw new DomainError('NOT_FOUND', 404);
  return { project, request, task, parent, relationships, review };
}

export function requestResponse(request: ChangeRequest) {
  return {
    id: request.id,
    projectId: requireFound(request.project).id,
    taskId: requireFound(request.task).id,
    checklistItemId: request.checklistEntry?.id ?? null,
    createdByUserId: requireFound(request.createdBy).id,
    title: request.title,
    reason: request.reason,
    impactType: request.impactType,
    priority: request.priority,
    costImpact: request.costImpact,
    timeImpactDays: request.timeImpactDays,
    proposedChanges: request.proposedChanges,
    status: request.status,
    reviewRound: request.reviewRound,
    escalatedToUserId: request.escalatedTo?.id ?? null,
    resolution: request.resolution,
    resolvedByUserId: request.resolvedBy?.id ?? null,
    resolvedAt: request.resolvedAt,
    revision: request.revision,
    updatedAt: request.updatedAt,
    createdAt: request.createdAt,
  };
}
