import { workspaceResponse } from "../queries/public-responses.js";
import { workspaceRoleResponse } from "../queries/public-responses.js";
import { workspaceMemberResponse } from "../queries/public-responses.js";
import { workspaceRead } from "../queries/relation-reads.js";
import { workspaceRoleRead } from "../queries/relation-reads.js";
import { Inject, Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockIdentity } from "../../database/locks.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { assertRevision } from "../../request-retries/saved-request-results.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { User } from "../../users/entities/user.entity.js";
import { Workspace } from "../entities/workspace.entity.js";
import { WorkspaceRole } from "../entities/workspace-role.entity.js";
import { WorkspaceMember } from "../entities/workspace-member.entity.js";
import { workspaceAccess } from "../queries/access.js";
import type {
  CreateWorkspaceDto,
  UpdateWorkspaceDto,
  PageDto,
} from "../dtos/workspace.dto.js";

@Injectable()
export class WorkspacesService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, input: CreateWorkspaceDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      const user = requireFound(
        await manager.findOne(User, {
          where: { id: userId },
          select: { id: true, pkid: true, disabledAt: true },
        }),
      );
      if (user.disabledAt) throw new DomainError("ACCOUNT_UNAVAILABLE", 401);
      const workspace = await manager.save(
        Workspace,
        manager.create(Workspace, { ...input, createdBy: { pkid: user.pkid } }),
      );
      const owner = await manager.save(
        WorkspaceRole,
        manager.create(WorkspaceRole, {
          workspace: { pkid: workspace.pkid },
          name: "Owner",
          permissions: ["*"],
          protected: true,
        }),
      );
      await manager.insert(WorkspaceRole, {
        workspace: { pkid: workspace.pkid },
        name: "Member",
        permissions: ["projects.create"],
        protected: true,
      });
      await manager.insert(WorkspaceMember, {
        workspace: { pkid: workspace.pkid },
        user: { pkid: user.pkid },
        role: { pkid: owner.pkid },
      });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: workspace.id,
        eventType: "WORKSPACE_CREATED",
        resourceType: "WORKSPACE",
        resourceId: workspace.id,
        visibility: "WORKSPACE",
      });
      return manager
        .findOneOrFail(Workspace, {
          ...workspaceRead,
          where: { id: workspace.id },
        })
        .then(workspaceResponse);
    });
  }

  list(userId: string, query: PageDto) {
    return this.database.transaction(async (manager) => {
      const user = requireFound(
        await manager.findOne(User, {
          where: { id: userId },
          select: { id: true, pkid: true, disabledAt: true },
        }),
      );
      return manager
        .createQueryBuilder(Workspace, "workspace")
        .setFindOptions(workspaceRead)
        .innerJoin(
          WorkspaceMember,
          "membership",
          "membership.workspace_pkid=workspace.pkid AND membership.user_pkid=:userPkid AND membership.active=true",
          { userPkid: user.pkid },
        )
        .where("workspace.archivedAt IS NULL")
        .andWhere(query.search ? "workspace.name ILIKE :search" : "TRUE", {
          search: `%${query.search ?? ""}%`,
        })
        .orderBy(`workspace.${query.sort}`, query.direction)
        .addOrderBy("workspace.id", "ASC")
        .skip(query.offset)
        .take(query.limit)
        .getMany()
        .then((rows) =>
          rows.map((workspace) => ({
            workspace: workspaceResponse(workspace),
          })),
        );
    });
  }

  detail(userId: string, id: string) {
    return this.database.transaction(async (manager) => {
      const access = await workspaceAccess(manager, id, userId);
      return {
        ...workspaceResponse(access.workspace),
        roles: await manager
          .find(WorkspaceRole, {
            ...workspaceRoleRead,
            where: { workspace: { id: id } },
          })
          .then((rows) => rows.map(workspaceRoleResponse)),
        membership: workspaceMemberResponse(access.membership),
      };
    });
  }

  update(userId: string, id: string, input: UpdateWorkspaceDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      const { workspace } = await workspaceAccess(
        manager,
        id,
        userId,
        "workspace.manage",
        input.archived === false,
      );
      assertRevision(workspace.revision, input.expectedRevision);
      if (
        workspace.archivedAt &&
        (input.archived !== false ||
          input.name !== undefined ||
          input.discoveryEnabled !== undefined)
      )
        throw new DomainError("RESTORE_WITHOUT_OTHER_EDITS");
      const updated = await manager.update(
        Workspace,
        { id, revision: input.expectedRevision },
        {
          name: input.name,
          discoveryEnabled: input.discoveryEnabled,
          archivedAt:
            input.archived === undefined
              ? undefined
              : input.archived
                ? new Date()
                : null,
          revision: workspace.revision + 1,
          updatedAt: new Date(),
        },
      );
      if (!updated.affected) throw new DomainError("STALE_REVISION");
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: id,
        eventType: "WORKSPACE_UPDATED",
        before: workspaceResponse(workspace),
        after: workspaceResponse(
          await manager.findOneOrFail(Workspace, {
            ...workspaceRead,
            where: { id },
          }),
        ),
        resourceType: "WORKSPACE",
        resourceId: id,
        visibility: "WORKSPACE",
      });
      return manager
        .findOneOrFail(Workspace, {
          ...workspaceRead,
          where: { id },
        })
        .then(workspaceResponse);
    });
  }
}
