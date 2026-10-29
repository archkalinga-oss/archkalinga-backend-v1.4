import { workspaceMemberResponse } from '../queries/public-responses.js';
import { workspaceRoleResponse } from '../queries/public-responses.js';
import { workspaceMemberRead } from '../queries/relation-reads.js';
import { workspaceRoleRead } from '../queries/relation-reads.js';
import { resolveWorkspace } from '../queries/resolve-workspace.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { Inject, Injectable } from '@nestjs/common';
import { IsNull, type EntityManager } from 'typeorm';
import { Database } from '../../database/database.js';
import { lockIdentity } from '../../database/locks.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { assertRevision } from '../../request-retries/saved-request-results.js';
import { workspaceAccess } from '../../workspaces/queries/access.js';
import { User } from '../../users/entities/user.entity.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { Project } from '../../projects/entities/project.entity.js';
import { ProjectMembership } from '../../projects/entities/project-membership.entity.js';
import { WorkspaceRole } from '../entities/workspace-role.entity.js';
import { WorkspaceMember } from '../entities/workspace-member.entity.js';
import type {
  MemberDto,
  MemberPageDto,
  RoleDto,
  UpdateRoleDto,
} from '../../workspaces/dtos/workspace.dto.js';

async function accessScope(
  manager: EntityManager,
  id: string,
  userId: string,
  permission: string,
): Promise<void> {
  await workspaceAccess(manager, id, userId, permission);
}

@Injectable()
export class WorkspaceMembersService {
  constructor(@Inject(Database) private readonly database: Database) {}

  list(userId: string, id: string, query: MemberPageDto) {
    return this.database.transaction(async (manager) => {
      await accessScope(manager, id, userId, 'members.manage');
      const workspace = await resolveWorkspace(manager, id);
      const rows = await manager
        .createQueryBuilder(WorkspaceMember, 'membership')
        .innerJoin('membership.user', 'user')
        .addSelect(['user.pkid', 'user.id', 'user.displayName', 'user.email'])
        .innerJoin('membership.workspace', 'memberScope')
        .addSelect(['memberScope.pkid', 'memberScope.id'])
        .innerJoin('membership.role', 'memberRole')
        .addSelect(['memberRole.pkid', 'memberRole.id'])
        .where('membership.workspace_pkid=:workspacePkid', {
          workspacePkid: workspace.pkid,
        })
        .andWhere(query.search ? 'user.displayName ILIKE :search' : 'TRUE', {
          search: `%${query.search ?? ''}%`,
        })
        .orderBy(
          query.sort === 'name' ? 'user.displayName' : 'membership.createdAt',
          query.direction,
        )
        .addOrderBy('membership.id', 'ASC')
        .skip(query.offset)
        .take(query.limit)
        .getMany();
      return rows.map((membership) => {
        const user = requireFound(membership.user);
        return {
          membership: workspaceMemberResponse(membership),
          displayName: user.displayName,
          email: user.email,
        };
      });
    });
  }

  change(userId: string, id: string, memberUserId: string, input: MemberDto) {
    return this.database.transaction(async (manager) => {
      for (const value of [...new Set([userId, memberUserId])].sort())
        await lockIdentity(manager, value);

      await accessScope(manager, id, userId, 'members.manage');
      const membership = requireFound(
        await manager.findOne(WorkspaceMember, {
          ...workspaceMemberRead,

          where: { workspace: { id: id }, user: { id: memberUserId } },
          lock: {
            mode: 'pessimistic_write',
            tables: ['workspace_members'],
          },
        }),
      );
      assertRevision(membership.revision, input.expectedRevision);
      const role = requireFound(
        await manager.findOne(WorkspaceRole, {
          ...workspaceRoleRead,
          where: {
            id: requireFound(membership.role).id,
            workspace: { id: id },
          },
        }),
      );
      if (role.protected && role.name === 'Owner')
        throw new DomainError('PROTECTED_OWNER');
      const next = input.roleId
        ? requireFound(
            await manager.findOne(WorkspaceRole, {
              ...workspaceRoleRead,
              where: { id: input.roleId, workspace: { id: id } },
            }),
          )
        : undefined;
      if (next?.protected && next.name === 'Owner')
        throw new DomainError('PROTECTED_OWNER');
      const memberUser = await resolveUser(manager, memberUserId);
      const workspace = await resolveWorkspace(manager, id);
      if (input.active === true)
        requireFound(
          await manager.findOne(User, {
            where: { id: memberUserId, disabledAt: IsNull() },
            select: { id: true, pkid: true },
          }),
        );
      if (input.active === false) {
        const duties = await manager
          .createQueryBuilder(Task, 'task')
          .innerJoin(Project, 'project', 'project.pkid=task.project_pkid')
          .where(
            'task.reportee_user_pkid=:memberUserPkid AND task.deletedAt IS NULL',
            { memberUserPkid: memberUser.pkid },
          )
          .andWhere('project.workspace_pkid=:workspacePkid', {
            workspacePkid: workspace.pkid,
          })
          .getExists();
        if (duties) throw new DomainError('UNRESOLVED_REPORTEE_DUTIES');
        const memberships = await manager
          .createQueryBuilder(ProjectMembership, 'membership')
          .innerJoin(Project, 'project', 'project.pkid=membership.project_pkid')
          .where(
            'project.workspace_pkid=:workspacePkid AND membership.user_pkid=:memberUserPkid AND membership.active=true',
            { workspacePkid: workspace.pkid, memberUserPkid: memberUser.pkid },
          )
          .getExists();
        if (memberships) throw new DomainError('ACTIVE_PROJECT_MEMBERSHIPS');
      }

      await manager.update(
        WorkspaceMember,
        { id: membership.id },
        {
          role: next ? { pkid: next.pkid } : undefined,
          active: input.active,
          revision: membership.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: 'WORKSPACE_MEMBER_CHANGED',
        before: workspaceMemberResponse(membership),
        after: workspaceMemberResponse(
          await manager.findOneOrFail(WorkspaceMember, {
            ...workspaceMemberRead,
            where: { id: membership.id },
          }),
        ),
        resourceType: 'WORKSPACE_MEMBER',
        resourceId: membership.id,
        visibility: 'WORKSPACE',
      });
      return manager
        .findOneOrFail(WorkspaceMember, {
          ...workspaceMemberRead,
          where: { id: membership.id },
        })
        .then(workspaceMemberResponse);
    });
  }
}

@Injectable()
export class WorkspaceRolesService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, id: string, input: RoleDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await accessScope(manager, id, userId, 'roles.manage');
      const role = await manager.save(
        WorkspaceRole,
        manager.create(WorkspaceRole, {
          workspace: { pkid: (await resolveWorkspace(manager, id)).pkid },
          ...input,
        }),
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: 'WORKSPACE_ROLE_CREATED',
        resourceType: 'WORKSPACE_ROLE',
        resourceId: role.id,
        visibility: 'WORKSPACE',
      });
      return manager
        .findOneOrFail(WorkspaceRole, {
          ...workspaceRoleRead,
          where: { id: role.id },
        })
        .then(workspaceRoleResponse);
    });
  }

  update(userId: string, id: string, roleId: string, input: UpdateRoleDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await accessScope(manager, id, userId, 'roles.manage');
      const role = requireFound(
        await manager.findOne(WorkspaceRole, {
          ...workspaceRoleRead,

          where: { id: roleId, workspace: { id: id } },
          lock: {
            mode: 'pessimistic_write',
            tables: ['workspace_roles'],
          },
        }),
      );
      if (role.protected) throw new DomainError('PROTECTED_ROLE');
      assertRevision(role.revision, input.expectedRevision);
      await manager.update(
        WorkspaceRole,
        { id: roleId },
        {
          name: input.name,
          permissions: input.permissions,
          revision: role.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: 'WORKSPACE_ROLE_UPDATED',
        before: workspaceRoleResponse(role),
        after: workspaceRoleResponse(
          await manager.findOneOrFail(WorkspaceRole, {
            ...workspaceRoleRead,
            where: { id: roleId },
          }),
        ),
        resourceType: 'WORKSPACE_ROLE',
        resourceId: roleId,
        visibility: 'WORKSPACE',
      });
      return manager
        .findOneOrFail(WorkspaceRole, {
          ...workspaceRoleRead,
          where: { id: roleId },
        })
        .then(workspaceRoleResponse);
    });
  }

  remove(userId: string, id: string, roleId: string, revision: number) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await accessScope(manager, id, userId, 'roles.manage');
      const role = requireFound(
        await manager.findOne(WorkspaceRole, {
          ...workspaceRoleRead,

          where: { id: roleId, workspace: { id: id } },
          lock: {
            mode: 'pessimistic_write',
            tables: ['workspace_roles'],
          },
        }),
      );
      if (role.protected) throw new DomainError('PROTECTED_ROLE');
      assertRevision(role.revision, revision);
      await manager.delete(WorkspaceRole, { id: roleId });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: 'WORKSPACE_ROLE_DELETED',
        before: workspaceRoleResponse(role),
        resourceType: 'WORKSPACE_ROLE',
        resourceId: roleId,
        visibility: 'WORKSPACE',
      });
      return { id: roleId, deleted: true };
    });
  }
}
