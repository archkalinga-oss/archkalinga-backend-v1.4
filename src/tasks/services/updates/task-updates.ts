import { saveAssignmentRequests } from './save-assignment-requests.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../../dtos/updates/task-mutation.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { Task } from '../../entities/task.entity.js';
import { taskUpdateNames } from '../../helpers/updates/task-update-names.js';
import {
  requireManager,
  requireTaskAccess,
  validateAssignees,
} from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';

export type TaskUpdate =
  | { operationName: 'ASSIGN_TASK'; input: AssignTaskDto }
  | { operationName: 'CHANGE_REPORTEE'; input: ChangeTaskReporteeDto }
  | { operationName: 'UPDATE_TASK'; input: UpdateTaskDto }
  | { operationName: 'ADD_CHECKLIST_ITEM'; input: AddChecklistEntryDto };

export async function applyTaskUpdate(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  operation: TaskUpdate,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  const { input, operationName } = operation;
  let createdEntry: { itemId: string; revision: number } | undefined;
  const scope = {
    projectId,
    actorUserId: userId,
    scope: 'TASK' as const,
    taskId,
    operationName: taskUpdateNames(operationName).request,
    idempotencyKey: input.idempotencyKey,
  };
  requireManager(access);
  if (operation.operationName === 'ASSIGN_TASK') {
    if (
      operation.input.assigneeUserIds !== undefined &&
      operation.input.assigneeMembershipIds !== undefined
    )
      throw new DomainError('AMBIGUOUS_ASSIGNEES', 400);
    if (operation.input.assigneeUserIds !== undefined)
      await resolveTaskAssignees(manager, projectId, operation.input);
  }
  const saved = await findSavedRequestResult(manager, scope, input);
  if (saved !== undefined) return { replayed: true, receipt: saved };
  assertRevision(access.task.revision, input.expectedRevision);
  switch (operation.operationName) {
    case 'ASSIGN_TASK': {
      if (
        operation.input.assigneeUserIds === undefined &&
        operation.input.assigneeMembershipIds === undefined
      )
        throw new DomainError('ASSIGNEE_SELECTION_REQUIRED', 400);
      const users = await resolveTaskAssignees(
        manager,
        projectId,
        operation.input,
      );
      await saveAssignmentRequests(manager, projectId, taskId, userId, users);
      break;
    }
    case 'CHANGE_REPORTEE': {
      const [reportee] = await resolveMemberships(manager, projectId, [
        operation.input.membershipId,
      ]);
      if (!reportee)
        throw new DomainError('ACTIVE_PROJECT_MEMBER_REQUIRED', 400);
      await validateAssignees(manager, projectId, [reportee]);
      await manager.update(
        Task,
        { id: taskId },
        {
          reportee: {
            pkid: requireFound(
              await manager.findOne(User, {
                select: { id: true, pkid: true },
                where: { id: reportee },
              }),
            ).pkid,
          },
        },
      );
      break;
    }
    case 'UPDATE_TASK':
      await manager.query(
        'update tasks set title=coalesce($1,title),description=coalesce($2::jsonb,description) where id=$3',
        [
          operation.input.title ?? null,
          operation.input.description === undefined
            ? null
            : JSON.stringify(operation.input.description),
          taskId,
        ],
      );
      break;
    case 'ADD_CHECKLIST_ITEM': {
      await assertOpenParent(manager, projectId, taskId);
      const todo = requireFound(
        await manager.findOneBy(ProjectStatus, {
          project: { id: projectId },
          canonical: true,
          stage: 'TODO',
        }),
      );
      const added = await manager.save(
        Checklist,
        manager.create(Checklist, {
          project: {
            pkid: requireFound(
              await manager.findOne(Project, {
                select: { id: true, pkid: true },
                where: { id: projectId },
              }),
            ).pkid,
          },
          task: {
            pkid: requireFound(
              await findTaskByPublicId(manager, projectId, taskId),
            ).pkid,
          },
          title: operation.input.title,
          description: operation.input.description,
          status: { pkid: todo.pkid },
          effectiveStage: 'TODO',
        }),
      );
      createdEntry = { itemId: added.id, revision: added.revision };
      await recalculateProject(manager, projectId, userId, 'CHECKLIST_ADDED');
      break;
    }
  }
  await manager.update(
    Task,
    { id: taskId },
    { revision: access.task.revision + 1, updatedAt: new Date() },
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    taskId,
    actorUserId: userId,
    eventType: taskUpdateNames(operationName).event,
    resourceType: 'TASK',
    resourceId: taskId,
  });
  const result = createdEntry ?? { taskId };
  await saveRequestResult(manager, scope, input, result);
  return { receipt: result, replayed: false };
}
