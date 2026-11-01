import { changeRequestReviewRead } from '../queries/relation-reads.js';
import { changeRequestRead } from '../queries/relation-reads.js';
import { requireFound } from '../../common/errors/domain-error.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import type { EntityManager } from 'typeorm';
import { ChangeRequestReview } from '../entities/change-request-review.entity.js';
import { requireProjectAccess } from '../../tasks/queries/shared/access.js';
import { DomainError } from '../../common/errors/domain-error.js';

export async function assignReviewer(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  reviewRound: number,
  userId: string,
): Promise<void> {
  await requireProjectAccess(manager, projectId, userId);
  const existing = await manager.findOne(ChangeRequestReview, {
    ...changeRequestReviewRead,
    where: {
      changeRequest: { id: requestId },
      reviewRound,
      reviewer: { id: userId },
    },
  });
  if (existing) throw new DomainError('REVIEWER_ALREADY_ASSIGNED');
  await manager.insert(ChangeRequestReview, {
    project: { pkid: (await resolveProject(manager, projectId)).pkid },
    changeRequest: {
      pkid: requireFound(
        await manager.findOne(ChangeRequest, {
          ...changeRequestRead,
          where: { id: requestId, project: { id: projectId } },
        }),
      ).pkid,
    },
    reviewRound,
    reviewer: { pkid: (await resolveUser(manager, userId)).pkid },
  });
}

export async function copyActiveReviewers(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  priorRound: number,
): Promise<void> {
  const previous = await manager.find(ChangeRequestReview, {
    ...changeRequestReviewRead,
    where: { changeRequest: { id: requestId }, reviewRound: priorRound },
  });
  for (const review of previous) {
    try {
      await requireProjectAccess(
        manager,
        projectId,
        requireFound(review.reviewer).id,
      );
    } catch (error) {
      if (error instanceof DomainError && error.status === 404) continue;
      throw error;
    }
    await manager.insert(ChangeRequestReview, {
      project: { pkid: (await resolveProject(manager, projectId)).pkid },
      changeRequest: {
        pkid: requireFound(
          await manager.findOne(ChangeRequest, {
            ...changeRequestRead,
            where: { id: requestId, project: { id: projectId } },
          }),
        ).pkid,
      },
      reviewRound: priorRound + 1,
      reviewer: {
        pkid: (await resolveUser(manager, requireFound(review.reviewer).id))
          .pkid,
      },
    });
  }
}
