import { userSessionRead } from "../queries/relation-reads.js";
import { ILike } from "typeorm";
import { Inject, Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockIdentity } from "../../database/locks.js";
import { queryRows } from "../../database/query.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { User } from "../entities/user.entity.js";
import { UserSession } from "../entities/user-session.entity.js";
import { lockActor } from "./session.service.js";
import { assertRecentReauthentication } from "../rules/session-rules.js";
import type { ActorContext } from "../interfaces/actor-context.js";

function assertAdministrator(actor: ActorContext): void {
  const ids = (process.env.PLATFORM_ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!ids.includes(actor.userId))
    throw new DomainError("PLATFORM_ADMIN_REQUIRED", 403);
}

@Injectable()
export class AdminService {
  constructor(@Inject(Database) private readonly database: Database) {}

  list(actor: ActorContext, offset: number, limit: number, search?: string) {
    assertAdministrator(actor);
    return this.database.transaction((manager) =>
      manager.find(User, {
        ...(search
          ? {
              where: [
                {
                  displayName: ILike(`%${search.replace(/[\\%_]/g, "\\$&")}%`),
                },
                { email: ILike(`%${search.replace(/[\\%_]/g, "\\$&")}%`) },
              ],
            }
          : {}),
        select: {
          id: true,
          email: true,
          displayName: true,
          disabledAt: true,
          emailVerifiedAt: true,
        },
        order: { id: "ASC" },
        skip: offset,
        take: limit,
      }),
    );
  }

  preflight(
    actor: ActorContext,
    userId: string,
    offset: number,
    limit: number,
  ) {
    assertAdministrator(actor);
    return this.database.transaction(async (manager) => {
      for (const id of [...new Set([actor.userId, userId])].sort())
        await lockIdentity(manager, id);
      await lockActor(manager, actor);
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: actor.sessionId },
      });
      assertRecentReauthentication(session.reauthenticatedAt);
      const target = requireFound(
        await manager.findOneBy(User, { id: userId }),
      );
      const reporteeDuties = await queryRows<{
        taskId: string;
        projectId: string;
        revision: number;
      }>(
        manager,
        'select t.id as "taskId",p.id as "projectId",t.revision from tasks t join projects p on p.pkid=t.project_pkid where t.reportee_user_pkid=$1 and t.deleted_at is null order by t.id offset $2 limit $3',
        [target.pkid, offset, limit + 1],
      );
      const workspaces = await queryRows<{
        workspaceId: string;
        revision: number;
        role: string;
        protectedRole: boolean;
      }>(
        manager,
        'select w.id as "workspaceId",m.revision,r.name as role,r.protected as "protectedRole" from workspace_members m join workspaces w on w.pkid=m.workspace_pkid join workspace_roles r on r.pkid=m.role_pkid where m.user_pkid=$1 and m.active order by m.id offset $2 limit $3',
        [target.pkid, offset, limit + 1],
      );
      const projects = await queryRows<{
        projectId: string;
        revision: number;
        role: string;
        protectedRole: boolean;
      }>(
        manager,
        'select p.id as "projectId",m.revision,r.name as role,r.protected as "protectedRole" from project_memberships m join projects p on p.pkid=m.project_pkid join project_roles r on r.pkid=m.role_pkid where m.user_pkid=$1 and m.active order by m.id offset $2 limit $3',
        [target.pkid, offset, limit + 1],
      );
      return {
        reporteeDuties: reporteeDuties
          .slice(0, limit)
          .map((row) => ({ ...row, nextAction: "REASSIGN_REPORTEE" })),
        workspaces: workspaces.slice(0, limit).map((row) => ({
          ...row,
          nextAction:
            row.protectedRole && row.role === "Owner"
              ? "TRANSFER_OWNERSHIP"
              : "REMOVE_AFTER_PROJECT_MEMBERSHIPS",
        })),
        projects: projects.slice(0, limit).map((row) => ({
          ...row,
          nextAction:
            row.protectedRole && row.role === "Owner"
              ? "TRANSFER_OWNERSHIP"
              : "REMOVE_AFTER_REPORTEE_DUTIES",
        })),
        nextOffset:
          Math.max(reporteeDuties.length, workspaces.length, projects.length) >
          limit
            ? offset + limit
            : null,
      };
    });
  }

  setDisabled(actor: ActorContext, userId: string, disabled: boolean) {
    assertAdministrator(actor);
    if (actor.userId === userId)
      throw new DomainError("ADMIN_SELF_DISABLE_FORBIDDEN");
    return this.database.transaction(async (manager) => {
      for (const id of [...new Set([actor.userId, userId])].sort())
        await lockIdentity(manager, id);
      await lockActor(manager, actor);
      const target = requireFound(
        await manager.findOneBy(User, { id: userId }),
      );
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: actor.sessionId },
      });
      assertRecentReauthentication(session.reauthenticatedAt);
      if (disabled) {
        const duties = await queryRows<{ id: string }>(
          manager,
          "select id from tasks where reportee_user_pkid=$1 and deleted_at is null limit 1",
          [target.pkid],
        );
        if (duties.length)
          throw new DomainError("RESOLVE_REPORTEE_RESPONSIBILITIES_FIRST");
        const owners = await queryRows<{ id: string }>(
          manager,
          "select m.id from workspace_members m join workspace_roles r on r.pkid=m.role_pkid where m.user_pkid=$1 and m.active and r.protected and r.name='Owner' union all select m.id from project_memberships m join project_roles r on r.pkid=m.role_pkid where m.user_pkid=$1 and m.active and r.protected and r.name='Owner'",
          [target.pkid],
        );
        if (owners.length) throw new DomainError("RESOLVE_OWNERSHIP_FIRST");
      }
      await manager.update(
        User,
        { id: userId },
        {
          disabledAt: disabled ? new Date() : null,
          tokenGeneration: target.tokenGeneration + 1,
          revision: target.revision + 1,
          updatedAt: new Date(),
        },
      );
      await manager.update(
        UserSession,
        { user: { pkid: target.pkid } },
        { revokedAt: new Date() },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: actor.userId,
        eventType: disabled ? "ACCOUNT_DISABLED" : "ACCOUNT_ENABLED",
        resourceType: "USER",
        resourceId: userId,
        visibility: "SECURITY",
      });
    });
  }
}
