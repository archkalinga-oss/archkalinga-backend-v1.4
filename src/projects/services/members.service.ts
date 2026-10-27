import { projectMembershipResponse } from "../queries/public-responses.js";
import { projectRoleResponse } from "../queries/public-responses.js";
import { projectMembershipRead } from "../queries/relation-reads.js";
import { projectRoleRead } from "../queries/relation-reads.js";
import { projectRead } from "../queries/relation-reads.js";
import { resolveProject } from "../queries/resolve-project.js";
import { resolveUser } from "../../users/queries/resolve-user.js";
import { queryRows } from "../../database/query.js";
import { Inject, Injectable } from "@nestjs/common";
import { IsNull, type EntityManager } from "typeorm";
import { Database } from "../../database/database.js";
import { lockIdentity, lockProject } from "../../database/locks.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { assertRevision } from "../../request-retries/saved-request-results.js";
import { workspaceAccess } from "../../workspaces/queries/access.js";
import {
  requireProjectAccess,
  hasPermission,
} from "../../tasks/queries/access.js";
import { User } from "../../users/entities/user.entity.js";
import { Task } from "../../tasks/entities/task.entity.js";
import { Project } from "../../projects/entities/project.entity.js";
import { ProjectMembership } from "../../projects/entities/project-membership.entity.js";
import { ProjectRole } from "../entities/project-role.entity.js";

import type {
  MemberDto,
  MemberPageDto,
  RoleDto,
  UpdateRoleDto,
} from "../../workspaces/dtos/workspace.dto.js";

async function accessScope(
  manager: EntityManager,
  id: string,
  userId: string,
  permission: string,
): Promise<void> {
  const access = await requireProjectAccess(manager, id, userId);
  if (!hasPermission(access.permissions, permission))
    throw new DomainError("FORBIDDEN", 403);
}

@Injectable()
export class ProjectMembersService {
  constructor(@Inject(Database) private readonly database: Database) {}

  list(userId: string, id: string, query: MemberPageDto) {
    return this.database.transaction(async (manager) => {
      await accessScope(manager, id, userId, "members.manage");
      const project = await resolveProject(manager, id);
      const rows = await manager
        .createQueryBuilder(ProjectMembership, "membership")
        .innerJoin("membership.user", "user")
        .addSelect(["user.pkid", "user.id", "user.displayName", "user.email"])
        .innerJoin("membership.project", "memberScope")
        .addSelect(["memberScope.pkid", "memberScope.id"])
        .innerJoin("membership.role", "memberRole")
        .addSelect(["memberRole.pkid", "memberRole.id"])
        .where("membership.project_pkid=:projectPkid", {
          projectPkid: project.pkid,
        })
        .andWhere(query.search ? "user.displayName ILIKE :search" : "TRUE", {
          search: `%${query.search ?? ""}%`,
        })
        .orderBy(
          query.sort === "name" ? "user.displayName" : "membership.createdAt",
          query.direction,
        )
        .addOrderBy("membership.id", "ASC")
        .skip(query.offset)
        .take(query.limit)
        .getMany();
      return rows.map((membership) => {
        const user = requireFound(membership.user);
        return {
          membership: projectMembershipResponse(membership),
          displayName: user.displayName,
          email: user.email,
        };
      });
    });
  }

  assignmentMembers(userId: string, projectId: string, query: MemberPageDto) {
    return this.database.transaction(async (manager) => {
      await requireProjectAccess(manager, projectId, userId);
      const project = await resolveProject(manager, projectId);
      const rows = await queryRows<{
        membershipId: string;
        displayName: string;
      }>(
        manager,
        `select pm.id as "membershipId",u.display_name as "displayName" from project_memberships pm join users u on u.pkid=pm.user_pkid and u.disabled_at is null join workspace_members wm on wm.workspace_pkid=$2 and wm.user_pkid=pm.user_pkid and wm.active where pm.project_pkid=$1 and pm.active and ($3::text is null or u.display_name ilike $3) order by u.display_name,pm.id offset $4 limit $5`,
        [
          project.pkid,
          requireFound(project.workspace).pkid,
          query.search ? `%${query.search}%` : null,
          query.offset,
          query.limit + 1,
        ],
      );
      return {
        items: rows.slice(0, query.limit),
        nextOffset:
          rows.length > query.limit ? query.offset + query.limit : null,
      };
    });
  }

  change(userId: string, id: string, memberUserId: string, input: MemberDto) {
    return this.database.transaction(async (manager) => {
      for (const value of [...new Set([userId, memberUserId])].sort())
        await lockIdentity(manager, value);
      await lockProject(manager, id);
      await accessScope(manager, id, userId, "members.manage");
      const membership = requireFound(
        await manager.findOne(ProjectMembership, {
          ...projectMembershipRead,

          where: { project: { id: id }, user: { id: memberUserId } },
          lock: {
            mode: "pessimistic_write",
            tables: ["project_memberships"],
          },
        }),
      );
      assertRevision(membership.revision, input.expectedRevision);
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,
          where: { id: requireFound(membership.role).id, project: { id: id } },
        }),
      );
      if (role.protected && role.name === "Owner")
        throw new DomainError("PROTECTED_OWNER");
      const next = input.roleId
        ? requireFound(
            await manager.findOne(ProjectRole, {
              ...projectRoleRead,
              where: { id: input.roleId, project: { id: id } },
            }),
          )
        : undefined;
      if (next?.protected && next.name === "Owner")
        throw new DomainError("PROTECTED_OWNER");
      const memberUser = await resolveUser(manager, memberUserId);
      const project = await resolveProject(manager, id);
      if (input.active === true)
        requireFound(
          await manager.findOne(User, {
            where: { id: memberUserId, disabledAt: IsNull() },
            select: { id: true, pkid: true },
          }),
        );
      if (input.active === false) {
        const duties = await manager
          .createQueryBuilder(Task, "task")
          .where(
            "task.reportee_user_pkid=:memberUserPkid AND task.deletedAt IS NULL",
            { memberUserPkid: memberUser.pkid },
          )
          .andWhere("task.project_pkid=:projectPkid", {
            projectPkid: project.pkid,
          })
          .getExists();
        if (duties) throw new DomainError("UNRESOLVED_REPORTEE_DUTIES");
      }
      if (input.active === true) {
        const project = await manager.findOneOrFail(Project, {
          ...projectRead,
          where: { id },
        });
        await workspaceAccess(
          manager,
          requireFound(project.workspace).id,
          memberUserId,
        );
      }
      await manager.update(
        ProjectMembership,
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
        projectId: id,
        eventType: "PROJECT_MEMBER_CHANGED",
        before: projectMembershipResponse(membership),
        after: projectMembershipResponse(
          await manager.findOneOrFail(ProjectMembership, {
            ...projectMembershipRead,
            where: { id: membership.id },
          }),
        ),
        resourceType: "PROJECT_MEMBER",
        resourceId: membership.id,
        visibility: "PROJECT",
      });
      return manager
        .findOneOrFail(ProjectMembership, {
          ...projectMembershipRead,
          where: { id: membership.id },
        })
        .then(projectMembershipResponse);
    });
  }
}

@Injectable()
export class ProjectRolesService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, id: string, input: RoleDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      await accessScope(manager, id, userId, "roles.manage");
      const role = await manager.save(
        ProjectRole,
        manager.create(ProjectRole, {
          project: { pkid: (await resolveProject(manager, id)).pkid },
          ...input,
        }),
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId: id,
        eventType: "PROJECT_ROLE_CREATED",
        resourceType: "PROJECT_ROLE",
        resourceId: role.id,
        visibility: "PROJECT",
      });
      return manager
        .findOneOrFail(ProjectRole, {
          ...projectRoleRead,
          where: { id: role.id },
        })
        .then(projectRoleResponse);
    });
  }

  update(userId: string, id: string, roleId: string, input: UpdateRoleDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      await accessScope(manager, id, userId, "roles.manage");
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,

          where: { id: roleId, project: { id: id } },
          lock: {
            mode: "pessimistic_write",
            tables: ["project_roles"],
          },
        }),
      );
      if (role.protected) throw new DomainError("PROTECTED_ROLE");
      assertRevision(role.revision, input.expectedRevision);
      await manager.update(
        ProjectRole,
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
        projectId: id,
        eventType: "PROJECT_ROLE_UPDATED",
        before: projectRoleResponse(role),
        after: projectRoleResponse(
          await manager.findOneOrFail(ProjectRole, {
            ...projectRoleRead,
            where: { id: roleId },
          }),
        ),
        resourceType: "PROJECT_ROLE",
        resourceId: roleId,
        visibility: "PROJECT",
      });
      return manager
        .findOneOrFail(ProjectRole, {
          ...projectRoleRead,
          where: { id: roleId },
        })
        .then(projectRoleResponse);
    });
  }

  remove(userId: string, id: string, roleId: string, revision: number) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      await accessScope(manager, id, userId, "roles.manage");
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,

          where: { id: roleId, project: { id: id } },
          lock: {
            mode: "pessimistic_write",
            tables: ["project_roles"],
          },
        }),
      );
      if (role.protected) throw new DomainError("PROTECTED_ROLE");
      assertRevision(role.revision, revision);
      await manager.delete(ProjectRole, { id: roleId });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId: id,
        eventType: "PROJECT_ROLE_DELETED",
        before: projectRoleResponse(role),
        resourceType: "PROJECT_ROLE",
        resourceId: roleId,
        visibility: "PROJECT",
      });
      return { id: roleId, deleted: true };
    });
  }
}
