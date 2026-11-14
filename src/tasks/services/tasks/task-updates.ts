import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { TASK_UPDATE_NAMES } from '../../constants/task-update-names.js';
import { Task } from '../../entities/task.entity.js';
import type { TaskUpdateCommand } from '../../interfaces/task-update.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import {
  addTaskChecklistEntry,
  changeTaskReportee,
  replaceTaskAssignments,
  updateTaskDetails,
} from './task-update-records.js';

export async function applyTaskUpdate(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  operation: TaskUpdateCommand,
) {
  const taskAccess = await requireTaskAccess(
    manager,
    projectId,
    taskId,
    actorUserId,
  );
  const { input: mutationDto, operationName } = operation;
  let createdChecklistReceipt: { itemId: string; revision: number } | undefined;
  const scope = {
    projectId,
    actorUserId,
    scope: 'TASK' as const,
    taskId,
    operationName: TASK_UPDATE_NAMES[operationName].request,
    idempotencyKey: mutationDto.idempotencyKey,
  };
  requireManager(taskAccess);
  if (operation.operationName === 'ASSIGN_TASK') {
    if (
      operation.input.assigneeUserIds !== undefined &&
      operation.input.assigneeMembershipIds !== undefined
    )
      throw new DomainError('AMBIGUOUS_ASSIGNEES', 400);
    if (operation.input.assigneeUserIds !== undefined)
      await resolveTaskAssignees(manager, projectId, operation.input);
  }
  const savedReceipt = await findSavedRequestResult(
    manager,
    scope,
    mutationDto,
  );
  if (savedReceipt !== undefined)
    return { replayed: true, receipt: savedReceipt };
  assertRevision(taskAccess.task.revision, mutationDto.expectedRevision);
  switch (operation.operationName) {
    case 'ASSIGN_TASK':
      await replaceTaskAssignments(
        manager,
        projectId,
        taskId,
        actorUserId,
        operation.input,
      );
      break;
    case 'CHANGE_REPORTEE':
      await changeTaskReportee(manager, projectId, taskId, operation.input);
      break;
    case 'UPDATE_TASK':
      await updateTaskDetails(manager, taskId, operation.input);
      break;
    case 'ADD_CHECKLIST_ITEM':
      createdChecklistReceipt = await addTaskChecklistEntry(
        manager,
        projectId,
        taskId,
        actorUserId,
        operation.input,
      );
      break;
  }
  await manager.update(
    Task,
    { id: taskId },
    { revision: taskAccess.task.revision + 1, updatedAt: new Date() },
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    taskId,
    actorUserId,
    eventType: TASK_UPDATE_NAMES[operationName].event,
    resourceType: 'TASK',
    resourceId: taskId,
  });
  const updateReceipt = createdChecklistReceipt ?? { taskId };
  await saveRequestResult(manager, scope, mutationDto, updateReceipt);
  return { receipt: updateReceipt, replayed: false };
}
