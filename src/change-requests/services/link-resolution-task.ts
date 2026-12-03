import { changeRequestRead } from '../queries/relation-reads.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domain-error.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { getChangeRequestAccess, requestResponse } from '../queries/access.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';

/** Called inside task creation's locked transaction; relation and task commit together. */
export async function linkResolutionTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: { relatedChangeRequestId?: string; requiredForResolution?: boolean },
) {
  if (!input.relatedChangeRequestId) {
    if (input.requiredForResolution)
      throw new DomainError('RELATED_REQUEST_REQUIRED', 400);
    return;
  }
  const access = await getChangeRequestAccess(
    manager,
    projectId,
    input.relatedChangeRequestId,
    userId,
  );
  if (
    !access.relationships.current ||
    access.relationships.atRequester ||
    !['OPEN', 'ESCALATED', 'AWAITING_WORK'].includes(access.request.status)
  )
    throw new DomainError('REQUEST_TASK_LINK_FORBIDDEN', 403);
  if (taskId === access.task.id)
    throw new DomainError('REQUEST_TASK_CYCLE', 400);
  await manager.update(
    Task,
    { id: taskId },
    {
      relatedChangeRequest: { pkid: access.request.pkid },
      requiredForResolution: input.requiredForResolution ?? false,
    },
  );
  await manager.update(
    ChangeRequest,
    { id: access.request.id },
    {
      ...(input.requiredForResolution
        ? { status: 'AWAITING_WORK', workRequired: true }
        : {}),
      revision: access.request.revision + 1,
      updatedAt: new Date(),
    },
  );
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    taskId: access.task.id,
    eventType: 'CHANGE_REQUEST_TASK_LINKED',
    resourceType: 'CHANGE_REQUEST',
    resourceId: access.request.id,
    before: requestResponse(access.request),
    after: requestResponse(
      await manager.findOneOrFail(ChangeRequest, {
        ...changeRequestRead,
        where: { id: access.request.id },
      }),
    ),
    metadata: { childTaskId: taskId },
  });
}
