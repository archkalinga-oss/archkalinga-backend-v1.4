import { workspaceRead } from './relation-reads.js';
import { workspaceMemberRead } from './relation-reads.js';
import { workspaceRoleRead } from './relation-reads.js';
import { IsNull, type EntityManager } from 'typeorm';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { User } from '../../users/entities/user.entity.js';
import { Workspace } from '../entities/workspace.entity.js';
import { WorkspaceMember } from '../entities/workspace-member.entity.js';
import { WorkspaceRole } from '../entities/workspace-role.entity.js';
import { hasPermission } from '../../tasks/queries/shared/access.js';

export async function workspaceAccess(
  manager: EntityManager,
  workspaceId: string,
  userId: string,
  permission?: string,
  includeArchived = false,
) {
  requireFound(
    await manager.findOne(User, {
      where: { id: userId, disabledAt: IsNull() },
      select: { id: true, pkid: true },
    }),
  );
  const workspace = requireFound(
    await manager.findOne(Workspace, {
      ...workspaceRead,
      where: {
        id: workspaceId,
        ...(includeArchived ? {} : { archivedAt: IsNull() }),
      },
    }),
  );
  const membership = requireFound(
    await manager.findOne(WorkspaceMember, {
      ...workspaceMemberRead,
      where: {
        workspace: { id: workspaceId },
        user: { id: userId },
        active: true,
      },
    }),
  );
  const role = requireFound(
    await manager.findOne(WorkspaceRole, {
      ...workspaceRoleRead,
      where: {
        id: requireFound(membership.role).id,
        workspace: { id: workspaceId },
      },
    }),
  );
  if (permission && !hasPermission(role.permissions, permission))
    throw new DomainError('FORBIDDEN', 403);
  return { workspace, membership, role };
}
