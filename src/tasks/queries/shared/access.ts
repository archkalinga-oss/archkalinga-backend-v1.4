import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { WorkspaceMember } from '../../../workspaces/entities/workspace-member.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { IProjectAccess } from '../../interfaces/project-access.interface.js';
import type { ITaskAccessSnapshot } from '../../interfaces/task-access-snapshot.interface.js';
import type { ITaskAccess } from '../../interfaces/task-access.interface.js';
import { taskResponseRelations } from '../tasks/public-task-fields.js';
import { findTaskAncestors } from './task-ancestors.js';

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
): Promise<IProjectAccess> {
  const access = requireFound(
    await manager
      .createQueryBuilder(Project, 'project')
      .innerJoin(
        'project.workspace',
        'workspace',
        'workspace.archivedAt IS NULL',
      )
      .innerJoin(
        ProjectMembership,
        'membership',
        'membership.project = project.pkid AND membership.active = true',
      )
      .innerJoin(
        'membership.user',
        'actor',
        'actor.id = :userId AND actor.disabledAt IS NULL',
        { userId },
      )
      .innerJoin('membership.role', 'role', 'role.project = project.pkid')
      .innerJoin(
        WorkspaceMember,
        'workspace_member',
        'workspace_member.workspace = workspace.pkid AND workspace_member.user = actor.pkid AND workspace_member.active = true',
      )
      .select('workspace.id', 'workspaceId')
      .addSelect('role.permissions', 'permissions')
      .where('project.id = :projectId AND project.archivedAt IS NULL', {
        projectId,
      })
      .setLock('pessimistic_read', undefined, [
        'project',
        'membership',
        'role',
        'workspace_member',
        'workspace',
        'actor',
      ])
      .getRawOne<{ workspaceId: string; permissions: unknown }>(),
  );

  return access;
}

export async function requireTaskAccess(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  options: { includeDeletedTask?: boolean } = {},
): Promise<ITaskAccess> {
  const projectAccess = await requireProjectAccess(manager, projectId, userId);
  const taskEntity = requireFound(
    await manager.findOne(Task, {
      ...taskResponseRelations,
      where: {
        id: taskId,
        project: { id: projectId },
        ...(options.includeDeletedTask ? {} : { deletedAt: IsNull() }),
      },
    }),
  );
  const taskSnapshot: ITaskAccessSnapshot = {
    id: taskEntity.id,
    projectId: requireFound(taskEntity.project).id,
    parentTaskId: taskEntity.parentTask?.id ?? null,
    reporteeUserId: requireFound(taskEntity.reportee).id,
    createdByUserId: requireFound(taskEntity.createdBy).id,
    title: taskEntity.title,
    description: taskEntity.description,
    rank: taskEntity.rank,
    revision: taskEntity.revision,
    deletedAt: taskEntity.deletedAt,
  };
  const isAssignee = await manager.exists(TaskAssignee, {
    where: { task: { id: taskId }, user: { id: userId }, status: 'ACCEPTED' },
  });
  const ancestors = await findTaskAncestors(manager, projectId, taskId, {
    activeAncestorsOnly: true,
    maxDepth: 2000,
  });
  const canManage = ancestors.some((parent) => parent.reportee?.id === userId);
  if (
    !canManage &&
    !isAssignee &&
    !hasPermission(projectAccess.permissions, 'tasks.read_all')
  )
    throw new DomainError('NOT_FOUND', 404);
  return {
    project: projectAccess,
    task: taskSnapshot,
    isAssignee,
    isReportee: taskSnapshot.reporteeUserId === userId,
    canManage,
  };
}

export function requireManager(access: { canManage: boolean }): void {
  if (!access.canManage) throw new DomainError('TASK_MANAGER_REQUIRED', 403);
}

export async function requireActiveProjectUsers(
  manager: EntityManager,
  projectId: string,
  userIds: string[],
): Promise<void> {
  if (new Set(userIds).size !== userIds.length)
    throw new DomainError('DUPLICATE_ASSIGNEE');
  for (const userId of userIds)
    await requireProjectAccess(manager, projectId, userId);
}

/** Existing callers outside tasks retain their import while task code uses the precise name. */
export { requireActiveProjectUsers as validateAssignees };
