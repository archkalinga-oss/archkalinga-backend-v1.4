import { userSessionRead } from "../../users/queries/relation-reads.js";
import { workspaceRoleRead } from "../queries/relation-reads.js";
import { Inject, Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockIdentity } from "../../database/locks.js";
import { queryRows } from "../../database/query.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { assertRevision } from "../../request-retries/saved-request-results.js";
import { requestHash } from "../../request-retries/request-hash.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { lockActor } from "../../users/services/session.service.js";
import { assertRecentReauthentication } from "../../users/rules/session-rules.js";
import { UserSession } from "../../users/entities/user-session.entity.js";
import { workspaceAccess } from "../../workspaces/queries/access.js";
import { WorkspaceRole } from "../entities/workspace-role.entity.js";
import { WorkspaceMember } from "../entities/workspace-member.entity.js";
import type { ActorContext } from "../../users/interfaces/actor-context.js";
import type { OwnershipDto } from "../../workspaces/dtos/ownership.dto.js";

@Injectable()
export class WorkspaceOwnershipService {
  constructor(@Inject(Database) private readonly database: Database) {}

  transfer(actor: ActorContext, id: string, input: OwnershipDto) {
    return this.database.transaction(async (manager) => {
      for (const userId of [
        ...new Set([actor.userId, input.successorUserId]),
      ].sort())
        await lockIdentity(manager, userId);
      const actorUser = await lockActor(manager, actor);
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: actor.sessionId },
      });
      assertRecentReauthentication(session.reauthenticatedAt);
      await manager.query(
        "select pg_advisory_xact_lock(hashtextextended($1,0))",
        [`workspace:${id}`],
      );
      const access = await workspaceAccess(
        manager,
        id,
        actor.userId,
        undefined,
        true,
      );
      const current = access.membership;
      const role = access.role;
      const previous = await queryRows<{ metadata: { requestHash: string } }>(
        manager,
        "select metadata from audit_events where workspace_pkid=$1 and actor_user_pkid=$2 and event_type=$3 and metadata->>'idempotencyKey'=$4",
        [
          access.workspace.pkid,
          actorUser.pkid,
          "WORKSPACE_OWNERSHIP_TRANSFERRED",
          input.idempotencyKey,
        ],
      );
      if (previous[0]) {
        if (previous[0].metadata.requestHash !== requestHash(input))
          throw new DomainError("IDEMPOTENCY_KEY_REUSED");
        return { transferred: true, successorUserId: input.successorUserId };
      }
      if (!role.protected || role.name !== "Owner")
        throw new DomainError("OWNER_REQUIRED", 403);
      if (actor.userId === input.successorUserId)
        throw new DomainError("SUCCESSOR_MUST_DIFFER");
      const successor = (
        await workspaceAccess(
          manager,
          id,
          input.successorUserId,
          undefined,
          true,
        )
      ).membership;
      assertRevision(current.revision, input.expectedRevision);
      assertRevision(successor.revision, input.successorExpectedRevision);
      const memberRole = requireFound(
        await manager.findOne(WorkspaceRole, {
          ...workspaceRoleRead,
          where: { workspace: { id: id }, name: "Member", protected: true },
        }),
      );
      await manager.update(
        WorkspaceMember,
        { id: successor.id },
        {
          role: { pkid: role.pkid },
          revision: successor.revision + 1,
          updatedAt: new Date(),
        },
      );
      await manager.update(
        WorkspaceMember,
        { id: current.id },
        {
          role: { pkid: memberRole.pkid },
          revision: current.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: actor.userId,
        workspaceId: id,
        eventType: "WORKSPACE_OWNERSHIP_TRANSFERRED",
        resourceType: "WORKSPACE",
        resourceId: id,
        visibility: "WORKSPACE",
        before: { ownerUserId: actor.userId },
        after: { ownerUserId: input.successorUserId },
        metadata: {
          idempotencyKey: input.idempotencyKey,
          requestHash: requestHash(input),
        },
      });
      return { transferred: true, successorUserId: input.successorUserId };
    });
  }
}
