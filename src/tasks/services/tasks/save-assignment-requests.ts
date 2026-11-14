import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { taskUserReferences } from '../../queries/shared/task-user-references.js';

export async function saveAssignmentRequests(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  assigneeUserIds: readonly string[],
): Promise<void> {
  await resolveTaskAssignees(manager, projectId, {
    assigneeUserIds: [...assigneeUserIds],
  });
  const taskEntity = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const assignmentEntities = await manager.find(TaskAssignee, {
    where: { task: { id: taskId } },
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
  });
  for (const assignmentEntity of assignmentEntities)
    if (
      !assigneeUserIds.includes(requireFound(assignmentEntity.user).id) &&
      assignmentEntity.status !== 'CANCELLED'
    ) {
      await manager.update(
        TaskAssignee,
        { id: assignmentEntity.id },
        {
          status: 'CANCELLED',
          decidedAt: new Date(),
          revision: assignmentEntity.revision + 1,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId,
        projectId,
        taskId,
        eventType: 'TASK_ASSIGNMENT_CANCELLED',
        resourceType: 'TASK_ASSIGNMENT',
        resourceId: assignmentEntity.id,
      });
    }
  const userEntityById = await taskUserReferences(manager, [
    ...assigneeUserIds,
  ]);
  for (const userId of assigneeUserIds) {
    const assignmentEntity = assignmentEntities.find(
      (assignmentEntity) => assignmentEntity.user?.id === userId,
    );
    if (
      assignmentEntity?.status === 'ACCEPTED' ||
      assignmentEntity?.status === 'PENDING'
    )
      continue;
    const assignmentEntityToSave = assignmentEntity
      ? await manager.save(TaskAssignee, {
          ...assignmentEntity,
          status: 'PENDING',
          decidedAt: null,
          revision: assignmentEntity.revision + 1,
        })
      : await manager.save(
          TaskAssignee,
          manager.create(TaskAssignee, {
            project: taskEntity.project,
            task: taskEntity,
            user: requireFound(userEntityById.get(userId)),
            status: 'PENDING',
          }),
        );
    await recordActivityAndQueueDelivery(manager, {
      actorUserId,
      projectId,
      taskId,
      eventType: 'TASK_ASSIGNMENT_REQUESTED',
      resourceType: 'TASK_ASSIGNMENT',
      resourceId: assignmentEntityToSave.id,
      metadata: { userId },
    });
  }
}
