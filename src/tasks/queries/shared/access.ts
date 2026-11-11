import type { EntityManager } from 'typeorm';
import { queryRows } from '../../../database/query.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { TaskRow } from '../../interfaces/task-row.js';

export function hasPermission(
  permissions: unknown,
  permission: string,
): boolean {
  return (
    Array.isArray(permissions) &&
    (permissions.includes('*') || permissions.includes(permission))
  );
}

export async function requireProjectAccess(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const access = requireFound(
    (
      await queryRows<{ workspaceId: string; permissions: unknown }>(
        manager,
        `
 select p.workspace_id as "workspaceId", r.permissions from projects_uuid_rows p
 join project_memberships_uuid_rows pm on pm.project_id=p.id and pm.user_id=$2 and pm.active
 join project_roles_uuid_rows r on r.id=pm.role_id and r.project_id=p.id
 join workspace_members_uuid_rows wm on wm.workspace_id=p.workspace_id and wm.user_id=$2 and wm.active
 join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
 join users_uuid_rows u on u.id=$2 and u.disabled_at is null
 where p.id=$1 and p.archived_at is null for share of p,pm,r,wm,w,u`,
        [projectId, userId],
      )
    )[0],
  );
  return access;
}

export async function requireTaskAccess(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  options: { includeDeletedTask?: boolean } = {},
) {
  const project = await requireProjectAccess(manager, projectId, userId);
  const task = requireFound(
    (
      await queryRows<TaskRow>(
        manager,
        `select * from tasks_uuid_rows where id=$1 and project_id=$2 ${options.includeDeletedTask ? '' : 'and deleted_at is null'}`,
        [taskId, projectId],
      )
    )[0],
  );
  const isAssignee =
    (
      await queryRows<{ id: string }>(
        manager,
        "select id from task_assignees_uuid_rows where task_id=$1 and user_id=$2 and status='ACCEPTED'",
        [taskId, userId],
      )
    ).length > 0;
  const ancestors = await queryRows<{ reportee_user_id: string }>(
    manager,
    `with recursive parents as (
 select id,parent_task_id,reportee_user_id,array[id] as path from tasks_uuid_rows where id=$1 and project_id=$2
 union all select t.id,t.parent_task_id,t.reportee_user_id,p.path||t.id from tasks_uuid_rows t join parents p on t.id=p.parent_task_id
 where t.project_id=$2 and t.deleted_at is null and not t.id=any(p.path) and cardinality(p.path)<2000)
 select reportee_user_id from parents`,
    [taskId, projectId],
  );
  const canManage = ancestors.some(
    (parent) => parent.reportee_user_id === userId,
  );
  if (
    !canManage &&
    !isAssignee &&
    !hasPermission(project.permissions, 'tasks.read_all')
  )
    throw new DomainError('NOT_FOUND', 404);
  return {
    project,
    task,
    isAssignee,
    isReportee: task.reportee_user_id === userId,
    canManage,
  };
}

export function requireManager(access: { canManage: boolean }): void {
  if (!access.canManage) throw new DomainError('TASK_MANAGER_REQUIRED', 403);
}

export async function validateAssignees(
  manager: EntityManager,
  projectId: string,
  userIds: string[],
): Promise<void> {
  if (new Set(userIds).size !== userIds.length)
    throw new DomainError('DUPLICATE_ASSIGNEE');
  for (const userId of userIds)
    await requireProjectAccess(manager, projectId, userId);
}
