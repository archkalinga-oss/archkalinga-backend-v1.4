import { workspaceRoleRead } from "../queries/relation-reads.js";
import { workspaceInviteRead } from "../queries/relation-reads.js";
import { workspaceRead } from "../queries/relation-reads.js";
import { workspaceMemberRead } from "../queries/relation-reads.js";
import { resolveUser } from "../../users/queries/resolve-user.js";
import { Inject, Injectable } from "@nestjs/common";
import { IsNull } from "typeorm";
import { Database } from "../../database/database.js";
import { lockIdentity } from "../../database/locks.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { workspaceAccess } from "../../workspaces/queries/access.js";
import { User } from "../../users/entities/user.entity.js";
import {
  encryptDeliverySecret,
  hashToken,
  newSecret,
} from "../../users/security/token-crypto.js";
import { readEnvironment } from "../../configuration/environment.js";
import { Workspace } from "../entities/workspace.entity.js";
import { WorkspaceRole } from "../entities/workspace-role.entity.js";
import { WorkspaceInvite } from "../entities/workspace-invite.entity.js";
import { WorkspaceMember } from "../entities/workspace-member.entity.js";

import type { InvitationDto } from "../../workspaces/dtos/workspace.dto.js";

@Injectable()
export class WorkspaceInvitationsService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, id: string, input: InvitationDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      const { workspace } = await workspaceAccess(
        manager,
        id,
        userId,
        "members.manage",
      );
      const inviter = await resolveUser(manager, userId);
      const role = requireFound(
        await manager.findOne(WorkspaceRole, {
          ...workspaceRoleRead,
          where: { id: input.roleId, workspace: { id: id } },
        }),
      );
      if (role.protected && role.name === "Owner")
        throw new DomainError("PROTECTED_OWNER");
      const recipient = await manager.findOne(User, {
        where: { email: input.email },
        select: { id: true, pkid: true },
      });
      const token = newSecret();
      const invite = await manager.save(
        WorkspaceInvite,
        manager.create(WorkspaceInvite, {
          workspace: { pkid: workspace.pkid },
          email: input.email,
          role: { pkid: role.pkid },
          intended: recipient ? { pkid: recipient.pkid } : null,
          invitedBy: inviter,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 7 * 86400000),
        }),
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: "WORKSPACE_INVITED",
        resourceType: "WORKSPACE_INVITE",
        resourceId: invite.id,
        visibility: "WORKSPACE",
      });
      await manager.query(
        "insert into event_deliveries(event_type,project_pkid,payload) values ($1,$2,$3::jsonb)",
        [
          "EMAIL_WORKSPACE_INVITATION",
          null,
          JSON.stringify({
            kind: "EMAIL",
            to: input.email,
            template: "workspace-invitation",
            encryptedToken: encryptDeliverySecret(
              token,
              readEnvironment().jwtSecret,
            ),
            invitationId: invite.id,
            workspaceId: id,
          }),
        ],
      );
      return {
        id: invite.id,
        email: invite.email,
        status: invite.status,
        expiresAt: invite.expiresAt,
      };
    });
  }

  decide(userId: string, token: string, accept: boolean) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      const actor = requireFound(
        await manager.findOne(User, {
          where: { id: userId, disabledAt: IsNull() },
          select: { id: true, pkid: true, email: true, emailVerifiedAt: true },
        }),
      );

      const invite = requireFound(
        await manager.findOne(WorkspaceInvite, {
          ...workspaceInviteRead,

          where: { tokenHash: hashToken(token) },
          lock: {
            mode: "pessimistic_write",
            tables: ["workspace_invites"],
          },
        }),
      );
      if (
        invite.email.toLowerCase() !== actor.email.toLowerCase() ||
        ((invite.intended?.id ?? null) &&
          (invite.intended?.id ?? null) !== userId)
      )
        throw new DomainError("INVITE_RECIPIENT_MISMATCH", 403);
      if (!actor.emailVerifiedAt)
        throw new DomainError("EMAIL_VERIFICATION_REQUIRED", 403);
      const desired = accept ? "ACCEPTED" : "REJECTED";
      if (invite.status === desired)
        return { id: invite.id, status: invite.status };
      if (invite.status !== "PENDING" || invite.expiresAt <= new Date())
        throw new DomainError("INVITE_UNAVAILABLE");
      const workspace = requireFound(
        await manager.findOne(Workspace, {
          ...workspaceRead,
          where: {
            id: requireFound(invite.workspace).id,
            archivedAt: IsNull(),
          },
        }),
      );
      if (accept) {
        const member = await manager.findOne(WorkspaceMember, {
          ...workspaceMemberRead,
          where: {
            workspace: { id: requireFound(invite.workspace).id },
            user: { id: userId },
          },
        });
        if (member) {
          const role = requireFound(
            await manager.findOne(WorkspaceRole, {
              ...workspaceRoleRead,
              where: { id: requireFound(member.role).id },
            }),
          );
          if (role.protected && role.name === "Owner")
            throw new DomainError("PROTECTED_OWNER");
        }
        await manager.upsert(
          WorkspaceMember,
          {
            workspace: { pkid: workspace.pkid },
            user: { pkid: actor.pkid },
            role: {
              pkid: requireFound(
                await manager.findOne(WorkspaceRole, {
                  ...workspaceRoleRead,
                  where: {
                    id: requireFound(invite.role).id,
                    workspace: { id: requireFound(invite.workspace).id },
                  },
                }),
              ).pkid,
            },
            active: true,
            updatedAt: new Date(),
          },
          ["workspace", "user"],
        );
      }
      await manager.update(
        WorkspaceInvite,
        { id: invite.id },
        {
          status: desired,
          decidedAt: new Date(),
          revision: invite.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: requireFound(invite.workspace).id,
        eventType: `WORKSPACE_INVITE_${desired}`,
        resourceType: "WORKSPACE_INVITE",
        resourceId: invite.id,
        visibility: "WORKSPACE",
      });
      return { id: invite.id, status: desired };
    });
  }

  revoke(userId: string, id: string, inviteId: string) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await workspaceAccess(manager, id, userId, "members.manage");
      const invite = requireFound(
        await manager.findOne(WorkspaceInvite, {
          ...workspaceInviteRead,

          where: { id: inviteId, workspace: { id: id } },
          lock: {
            mode: "pessimistic_write",
            tables: ["workspace_invites"],
          },
        }),
      );
      if (invite.status === "REVOKED")
        return { id: invite.id, status: invite.status };
      if (invite.status !== "PENDING")
        throw new DomainError("INVITE_UNAVAILABLE");
      await manager.update(
        WorkspaceInvite,
        { id: invite.id },
        {
          status: "REVOKED",
          decidedAt: new Date(),
          revision: invite.revision + 1,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: "WORKSPACE_INVITE_REVOKED",
        resourceType: "WORKSPACE_INVITE",
        resourceId: invite.id,
        visibility: "WORKSPACE",
      });
      return { id: invite.id, status: "REVOKED" };
    });
  }
}
