import { taskWithPublicRelations } from '../shared/task-entities.js';
import {
  publicTaskFields,
  taskResponseRelations,
} from './public-task-fields.js';
import {
  publicChecklistEntryFields,
  checklistEntryResponseRelations,
} from '../checklists/public-checklist-entry-fields.js';
import type { EntityManager } from 'typeorm';
import { IsNull, In } from 'typeorm';
import { Task } from '../../entities/task.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { queryRows } from '../../../database/query.js';
import {
  requireProjectAccess,
  requireTaskAccess,
  hasPermission,
} from '../shared/access.js';
import { loadProjectProgress } from './calculate-project-progress.js';
import { executionAdvisories } from '../scheduling/execution-advisories.js';
import { boardCapabilities } from '../../rules/board-capabilities.js';
import type { Stage } from '../../rules/checklist-transitions.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { TaskListDto } from '../../dtos/tasks/task-list.dto.js';
import { filterVisibleTasks } from '../views/filter-task-views.js';

export async function visibleTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const tasks = await manager.find(Task, {
    ...taskResponseRelations,
    where: { project: { id: projectId }, deletedAt: IsNull() },
    order: { rank: 'ASC', id: 'ASC' },
  });
  if (tasks.length > 2000) throw new DomainError('WORK_GRAPH_LIMIT', 422);
  if (hasPermission(access.permissions, 'tasks.read_all')) return tasks;
  const assignments = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: {
      project: { id: projectId },
      user: { id: userId },
      status: 'ACCEPTED',
    },
  });
  const visible = new Set(assignments.map((row) => row.task!.id));
  for (const task of tasks) {
    let current: Task | undefined = task;
    const seen = new Set<string>();
    while (current) {
      if (seen.has(current.id)) throw new DomainError('HIERARCHY_CYCLE');
      seen.add(current.id);
      if (current.reportee!.id === userId) {
        visible.add(task.id);
        break;
      }
      current = tasks.find(
        (parent) => parent.id === (current?.parentTask?.id ?? null),
      );
    }
  }
  return tasks.filter((task) => visible.has(task.id));
}

export async function listTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
  page: TaskListDto,
) {
  const visible = await visibleTasks(manager, projectId, userId);
  const progress = await loadProjectProgress(manager, projectId);
  const tasks = await filterVisibleTasks(
    manager,
    projectId,
    visible,
    progress,
    page,
    false,
  );
  const access = await requireProjectAccess(manager, projectId, userId);
  return {
    items: tasks.slice(page.offset, page.offset + page.limit).map((task) => ({
      id: task.id,
      title: task.title,
      revision: task.revision,
      taskTypeId: task.taskType?.id ?? null,
      priorityId: task.priority?.id ?? null,
      severityId: task.severity?.id ?? null,
      ...progress.tasks.get(task.id),
    })),
    total: tasks.length,
    ...(hasPermission(access.permissions, 'tasks.read_all')
      ? { projectPercent: progress.projectPercent }
      : {}),
  };
}

export async function readTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  const task = requireFound(
    await taskWithPublicRelations(manager)
      .where(
        'task.id=:taskId and task.project_pkid=(select pkid from projects where id=:projectId) and task.deletedAt is null',
        { taskId, projectId },
      )
      .getOne(),
  );
  const progress = await loadProjectProgress(manager, projectId);
  const visible = await visibleTasks(manager, projectId, userId);
  const entries = await manager.find(Checklist, {
    ...checklistEntryResponseRelations,
    where: { task: { id: taskId }, deletedAt: IsNull() },
    order: { rank: 'ASC', id: 'ASC' },
  });
  const attempts = await queryRows<{
    checklist_entry_id: string;
    outcome: string;
  }>(
    manager,
    `select s.checklist_entry_id,s.outcome from checklist_submissions_uuid_rows s join checklists_uuid_rows e on e.id=s.checklist_entry_id where e.task_id=$1`,
    [taskId],
  );
  const memberships = await queryRows<{ id: string; user_id: string }>(
    manager,
    'select id,user_id from project_memberships_uuid_rows where project_id=$1',
    [projectId],
  );
  const assignments = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: { task: { id: taskId }, status: In(['PENDING', 'ACCEPTED']) },
  });
  const advisories = await executionAdvisories(manager, projectId, progress);
  const checklist = entries.map((entry) => {
    const stage = (entry.effectiveStage ??
      progress.tasks.get(entry.linkedChildTask?.id ?? '')?.stage ??
      'TODO') as Stage;
    const linkedChildTaskId = visible.some(
      (child) => child.id === (entry.linkedChildTask?.id ?? null),
    )
      ? (entry.linkedChildTask?.id ?? null)
      : null;
    const state = {
      stage,
      statusId: entry.status?.id ?? '',
      branchedTaskId: entry.linkedChildTask?.id ?? null,
      pendingAttemptId: attempts.some(
        (attempt) =>
          attempt.checklist_entry_id === entry.id &&
          attempt.outcome === 'PENDING',
      )
        ? 'pending'
        : null,
      acceptedAttemptId: attempts.some(
        (attempt) =>
          attempt.checklist_entry_id === entry.id &&
          attempt.outcome === 'ACCEPTED',
      )
        ? 'accepted'
        : null,
    };
    return {
      ...publicChecklistEntryFields(entry),
      advisories: advisories.get(entry.id) ?? [],
      linkedChildTaskId,
      capabilities: boardCapabilities(state, {
        activeMember: true,
        isAssignee: access.isAssignee,
        isReportee: access.isReportee,
      }),
      ...(linkedChildTaskId
        ? { progress: progress.tasks.get(linkedChildTaskId) }
        : {}),
    };
  });
  const labelIds = (
    await queryRows<{ label_id: string }>(
      manager,
      'select label_id from task_labels_uuid_rows where task_id=$1',
      [taskId],
    )
  ).map((row) => row.label_id);
  return {
    ...publicTaskFields(task),
    labelIds,
    advisories: advisories.get(taskId) ?? [],
    parentTaskId: visible.some(
      (parent) => parent.id === (task.parentTask?.id ?? null),
    )
      ? (task.parentTask?.id ?? null)
      : null,
    reporteeMembershipId:
      memberships.find((member) => member.user_id === task.reportee!.id)?.id ??
      null,
    assigneeMembershipIds: assignments.flatMap(
      (assignment) =>
        memberships.find((member) => member.user_id === assignment.user!.id)
          ?.id ?? [],
    ),
    ...progress.tasks.get(taskId),
    checklist,
    children: visible
      .filter((child) => (child.parentTask?.id ?? null) === taskId)
      .map((child) => ({
        id: child.id,
        title: child.title,
        ...progress.tasks.get(child.id),
      })),
    capabilities: {
      canManage: access.canManage,
      canExecute: access.isAssignee,
      canReview: access.isReportee,
    },
  };
}
