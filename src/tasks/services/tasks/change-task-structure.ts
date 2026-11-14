import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import { ChangeRequest } from '../../../change-requests/entities/change-request.entity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskComment } from '../../entities/task-comment.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import {
  requireActiveProjectUsers,
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { findTaskAncestors } from '../../queries/shared/task-ancestors.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { MoveTaskDto } from '../../dtos/tasks/task-structure.dto.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { loadProjectProgress } from '../../queries/tasks/calculate-project-progress.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';

export async function moveTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  moveTaskDto: MoveTaskDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, moveTaskDto.expectedRevision);
  const linked = await manager.find(Checklist, {
    where: { linkedChildTask: { id: taskId } },
    select: { pkid: true, id: true },
  });
  if (linked.length && moveTaskDto.parentTaskId !== access.task.parentTaskId)
    throw new DomainError('BRANCH_PARENT_IMMUTABLE');
  if (moveTaskDto.parentTaskId) {
    requireManager(
      await requireTaskAccess(
        manager,
        projectId,
        moveTaskDto.parentTaskId,
        userId,
      ),
    );
    if (
      moveTaskDto.parentTaskId !== access.task.parentTaskId &&
      (await loadProjectProgress(manager, projectId)).tasks.get(taskId)
        ?.stage !== 'DONE'
    )
      await assertOpenParent(manager, projectId, moveTaskDto.parentTaskId);
    const ancestors = await findTaskAncestors(
      manager,
      projectId,
      moveTaskDto.parentTaskId,
    );
    if (ancestors.some((parent) => parent.id === taskId))
      throw new DomainError('HIERARCHY_CYCLE');
    if (ancestors.length > 2000) throw new DomainError('WORK_GRAPH_LIMIT', 422);
  }
  const parentTask = moveTaskDto.parentTaskId
    ? requireFound(
        await findTaskByPublicId(manager, projectId, moveTaskDto.parentTaskId),
      )
    : null;
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({
      parentTask,
      rank: moveTaskDto.rank,
      revision: () => 'revision + 1',
      updatedAt: () => 'CURRENT_TIMESTAMP',
    })
    .where({ id: taskId })
    .execute();
  await recalculateProject(manager, projectId, userId, 'TASK_MOVED');
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_MOVED',
    resourceType: 'TASK',
    resourceId: taskId,
    before: {
      parentTaskId: access.task.parentTaskId,
      rank: access.task.rank,
    },
    after: moveTaskDto,
  });
}

export async function deleteEmptyTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  expectedRevision: number,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, expectedRevision);
  if (
    await manager.exists(TaskDependency, {
      where: [{ predecessor: { id: taskId } }, { successor: { id: taskId } }],
    })
  )
    throw new DomainError('REMOVE_DEPENDENCIES_BEFORE_DELETE');
  const children = await manager.exists(Task, {
    where: { parentTask: { id: taskId }, deletedAt: IsNull() },
  });
  const entries = await manager.exists(Checklist, {
    where: [{ task: { id: taskId } }, { linkedChildTask: { id: taskId } }],
  });
  if (children || entries)
    throw new DomainError('ONLY_EMPTY_TASK_CAN_BE_DELETED');
  const documents = await manager.exists(TaskDocument, {
    where: { task: { id: taskId } },
  });
  const requests = await manager.exists(ChangeRequest, {
    where: { task: { id: taskId } },
  });
  const comments = await manager.exists(TaskComment, {
    where: { task: { id: taskId } },
  });
  if (documents || requests || comments)
    throw new DomainError('HISTORICAL_WORK_CANNOT_BE_DELETED');
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({
      deletedAt: () => 'CURRENT_TIMESTAMP',
      revision: () => 'revision + 1',
    })
    .where({ id: taskId })
    .execute();
  await recalculateProject(manager, projectId, userId, 'TASK_DELETED');
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_DELETED',
    resourceType: 'TASK',
    resourceId: taskId,
  });
}

export async function inheritParentTaskReportee(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  expectedRevision: number,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, expectedRevision);
  if (!access.task.parentTaskId)
    throw new DomainError('ROOT_REPORTEE_REQUIRED');
  const parent = requireFound(
    await findTaskByPublicId(manager, projectId, access.task.parentTaskId),
  );
  if (parent.deletedAt) throw new DomainError('NOT_FOUND', 404);
  const reportee = requireFound(parent.reportee);
  await requireActiveProjectUsers(manager, projectId, [reportee.id]);
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({ reportee, revision: () => 'revision + 1' })
    .where({ id: taskId })
    .execute();
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_REPORTEE_CHANGED',
    resourceType: 'TASK',
    resourceId: taskId,
    before: { reporteeUserId: access.task.reporteeUserId },
    after: { reporteeUserId: reportee.id },
  });
}

export { classifyTask } from './classify-task.js';
