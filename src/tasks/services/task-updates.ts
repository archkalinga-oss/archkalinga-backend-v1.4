import { taskUserReferences } from '../queries/task-user-references.js';
import { findTaskByPublicId } from '../queries/task-entities.js';
import { User } from '../../users/entities/user.entity.js';
import { Project } from '../../projects/entities/project.entity.js';
import type { EntityManager } from 'typeorm';
import { Task } from '../entities/task.entity.js';
import { TaskAssignee } from '../entities/task-assignee.entity.js';
import { ChecklistEntry } from '../../checklists/entities/checklist-entry.entity.js';
import { ProjectStatus } from '../../projects/entities/project-status.entity.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import {
  requireTaskAccess,
  requireManager,
  validateAssignees,
} from '../queries/access.js';
import {
  assertRevision,
  findSavedRequestResult,
  saveRequestResult,
} from '../../request-retries/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { recalculateProject } from '../../scheduling/services/recalculate-project.js';
import { resolveMemberships, assertOpenParent } from './create-task.js';
import type {
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
  AddChecklistEntryDto,
} from '../dtos/task-mutation.dto.js';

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
    operationName: {
      ASSIGN_TASK: 'TASK_ASSIGN',
      CHANGE_REPORTEE: 'TASK_REPORTEE',
      UPDATE_TASK: 'TASK_EDIT',
      ADD_CHECKLIST_ITEM: 'CHECKLIST_ADD',
    }[operationName],
    idempotencyKey: input.idempotencyKey,
  };
  const saved = await findSavedRequestResult(manager, scope, input);
  if (saved !== undefined) return { replayed: true, receipt: saved };
  requireManager(access);
  assertRevision(access.task.revision, input.expectedRevision);
  switch (operation.operationName) {
    case 'ASSIGN_TASK': {
      const users = await resolveMemberships(
        manager,
        projectId,
        operation.input.assigneeMembershipIds,
      );
      await validateAssignees(manager, projectId, users);
      const task = requireFound(
        await findTaskByPublicId(manager, projectId, taskId),
      );
      const project = requireFound(task.project);
      const assignees = await taskUserReferences(manager, users);
      await manager.delete(TaskAssignee, { task: { pkid: task.pkid } });
      for (const assigned of users)
        await manager.insert(TaskAssignee, {
          project: { pkid: project.pkid },
          task: { pkid: task.pkid },
          user: { pkid: requireFound(assignees.get(assigned)).pkid },
        });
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
        ChecklistEntry,
        manager.create(ChecklistEntry, {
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
    eventType: {
      ASSIGN_TASK: 'TASK_ASSIGNED',
      CHANGE_REPORTEE: 'TASK_REPORTEE_CHANGED',
      UPDATE_TASK: 'TASK_UPDATED',
      ADD_CHECKLIST_ITEM: 'CHECKLIST_CREATED',
    }[operationName],
    resourceType: 'TASK',
    resourceId: taskId,
  });
  const result = createdEntry ?? { taskId };
  await saveRequestResult(manager, scope, input, result);
  return { receipt: result, replayed: false };
}
