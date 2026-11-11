import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { taskUserReferences } from '../../queries/shared/task-user-references.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';

export async function saveAssignmentRequests(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  users: readonly string[],
): Promise<void> {
  await resolveTaskAssignees(manager, projectId, {
    assigneeUserIds: [...users],
  });
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const rows = await manager.find(TaskAssignee, {
    where: { task: { id: taskId } },
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
  });
  for (const row of rows)
    if (
      !users.includes(requireFound(row.user).id) &&
      row.status !== 'CANCELLED'
    ) {
      await manager.update(
        TaskAssignee,
        { id: row.id },
        {
          status: 'CANCELLED',
          decidedAt: new Date(),
          revision: row.revision + 1,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId,
        projectId,
        taskId,
        eventType: 'TASK_ASSIGNMENT_CANCELLED',
        resourceType: 'TASK_ASSIGNMENT',
        resourceId: row.id,
      });
    }
  const references = await taskUserReferences(manager, [...users]);
  for (const userId of users) {
    const row = rows.find((row) => row.user?.id === userId);
    if (row?.status === 'ACCEPTED' || row?.status === 'PENDING') continue;
    const request = row
      ? await manager.save(TaskAssignee, {
          ...row,
          status: 'PENDING',
          decidedAt: null,
          revision: row.revision + 1,
        })
      : await manager.save(
          TaskAssignee,
          manager.create(TaskAssignee, {
            project: task.project,
            task,
            user: requireFound(references.get(userId)),
            status: 'PENDING',
          }),
        );
    await recordActivityAndQueueDelivery(manager, {
      actorUserId,
      projectId,
      taskId,
      eventType: 'TASK_ASSIGNMENT_REQUESTED',
      resourceType: 'TASK_ASSIGNMENT',
      resourceId: request.id,
      metadata: { userId },
    });
  }
}
