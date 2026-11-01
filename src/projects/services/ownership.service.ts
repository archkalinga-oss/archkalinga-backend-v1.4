import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { userSessionRead } from '../../users/queries/relation-reads.js';
import { projectRead } from '../queries/relation-reads.js';
import { projectMembershipRead } from '../queries/relation-reads.js';
import { projectRoleRead } from '../queries/relation-reads.js';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../common/request-deduplication/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { lockActor } from '../../users/services/session.service.js';
import { assertRecentReauthentication } from '../../users/rules/session-rules.js';
import { UserSession } from '../../users/entities/user-session.entity.js';
import { workspaceAccess } from '../../workspaces/queries/access.js';
import { Project } from '../entities/project.entity.js';
import { ProjectRole } from '../entities/project-role.entity.js';
import { ProjectMembership } from '../entities/project-membership.entity.js';
import type { ActorContext } from '../../users/interfaces/actor-context.js';
import type { OwnershipDto } from '../../workspaces/dtos/ownership.dto.js';

@Injectable()
export class ProjectOwnershipService {
  constructor(@Inject(Database) private readonly database: Database) {}

  transfer(actor: ActorContext, id: string, input: OwnershipDto) {
    return this.database.transaction(async (manager) => {
      for (const userId of [
        ...new Set([actor.userId, input.successorUserId]),
      ].sort())
        await lockIdentity(manager, userId);
      await lockActor(manager, actor);
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: actor.sessionId },
      });
      assertRecentReauthentication(session.reauthenticatedAt);
      await lockProject(manager, id);
      const project = requireFound(
        await manager.findOne(Project, { ...projectRead, where: { id } }),
      );
      await workspaceAccess(
        manager,
        requireFound(project.workspace).id,
        actor.userId,
      );
      const current = requireFound(
        await manager.findOne(ProjectMembership, {
          ...projectMembershipRead,
          where: {
            project: { id: id },
            user: { id: actor.userId },
            active: true,
          },
        }),
      );
      const scope = {
        projectId: id,
        actorUserId: actor.userId,
        operationName: 'TRANSFER_PROJECT_OWNERSHIP',
        scope: 'PROJECT' as const,
        idempotencyKey: input.idempotencyKey,
      };
      const previous = await findSavedRequestResult(manager, scope, input);
      if (previous !== undefined) return previous;
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,
          where: { id: requireFound(current.role).id, project: { id: id } },
        }),
      );
      if (!role.protected || role.name !== 'Owner')
        throw new DomainError('OWNER_REQUIRED', 403);
      if (actor.userId === input.successorUserId)
        throw new DomainError('SUCCESSOR_MUST_DIFFER');
      await workspaceAccess(
        manager,
        requireFound(project.workspace).id,
        input.successorUserId,
      );
      const successor = requireFound(
        await manager.findOne(ProjectMembership, {
          ...projectMembershipRead,
          where: {
            project: { id: id },
            user: { id: input.successorUserId },
            active: true,
          },
        }),
      );
      assertRevision(current.revision, input.expectedRevision);
      assertRevision(successor.revision, input.successorExpectedRevision);
      const memberRole = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,
          where: { project: { id: id }, name: 'Member', protected: true },
        }),
      );
      await manager.update(
        ProjectMembership,
        { id: successor.id },
        {
          role: { pkid: role.pkid },
          revision: successor.revision + 1,
          updatedAt: new Date(),
        },
      );
      await manager.update(
        ProjectMembership,
        { id: current.id },
        {
          role: { pkid: memberRole.pkid },
          revision: current.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: actor.userId,
        projectId: id,
        eventType: 'PROJECT_OWNERSHIP_TRANSFERRED',
        resourceType: 'PROJECT',
        resourceId: id,
        visibility: 'PROJECT',
        before: { ownerUserId: actor.userId },
        after: { ownerUserId: input.successorUserId },
      });
      const result = {
        transferred: true,
        successorUserId: input.successorUserId,
      };
      await saveRequestResult(manager, scope, input, result);
      return result;
    });
  }
}
