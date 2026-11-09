import { projectRoleRead } from '../queries/relation-reads.js';
import { projectInviteRead } from '../queries/relation-reads.js';
import { projectRead } from '../queries/relation-reads.js';
import { workspaceMemberRead } from '../../workspaces/queries/relation-reads.js';
import { projectMembershipRead } from '../queries/relation-reads.js';
import { resolveProject } from '../queries/resolve-project.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import {
  requireProjectAccess,
  hasPermission,
} from '../../tasks/queries/shared/access.js';
import { User } from '../../users/entities/user.entity.js';
import {
  encryptDeliverySecret,
  hashToken,
  newSecret,
} from '../../users/services/token-crypto.js';
import { readEnvironment } from '../../configuration/environment.js';
import { Project } from '../entities/project.entity.js';
import { ProjectRole } from '../entities/project-role.entity.js';
import { ProjectInvite } from '../entities/project-invite.entity.js';
import { ProjectMembership } from '../entities/project-membership.entity.js';
import { WorkspaceMember } from '../../workspaces/entities/workspace-member.entity.js';
import type { InvitationDto } from '../../workspaces/dtos/workspace.dto.js';

@Injectable()
export class ProjectInvitationsService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, id: string, input: InvitationDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      const access = await requireProjectAccess(manager, id, userId);
      const project = await resolveProject(manager, id);
      const inviter = await resolveUser(manager, userId);
      if (!hasPermission(access.permissions, 'members.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,
          where: { id: input.roleId, project: { id: id } },
        }),
      );
      if (role.protected && role.name === 'Owner')
        throw new DomainError('PROTECTED_OWNER');
      const recipient = await manager.findOne(User, {
        where: { email: input.email },
        select: { id: true, pkid: true },
      });
      const token = newSecret();
      const invite = await manager.save(
        ProjectInvite,
        manager.create(ProjectInvite, {
          project: { pkid: project.pkid },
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
        projectId: id,
        eventType: 'PROJECT_INVITED',
        resourceType: 'PROJECT_INVITE',
        resourceId: invite.id,
        visibility: 'PROJECT',
      });
      await manager.query(
        'insert into event_deliveries(event_type,project_pkid,payload) values ($1,$2,$3::jsonb)',
        [
          'EMAIL_PROJECT_INVITATION',
          project.pkid,
          JSON.stringify({
            kind: 'EMAIL',
            to: input.email,
            template: 'project-invitation',
            encryptedToken: encryptDeliverySecret(
              token,
              readEnvironment().jwtSecret,
            ),
            invitationId: invite.id,
            projectId: id,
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
      const initial = requireFound(
        await manager.findOne(ProjectInvite, {
          ...projectInviteRead,
          where: { tokenHash: hashToken(token) },
        }),
      );
      await lockProject(manager, requireFound(initial.project).id);
      const invite = requireFound(
        await manager.findOne(ProjectInvite, {
          ...projectInviteRead,

          where: { tokenHash: hashToken(token) },
          lock: {
            mode: 'pessimistic_write',
            tables: ['project_invites'],
          },
        }),
      );
      if (
        invite.email.toLowerCase() !== actor.email.toLowerCase() ||
        ((invite.intended?.id ?? null) &&
          (invite.intended?.id ?? null) !== userId)
      )
        throw new DomainError('INVITE_RECIPIENT_MISMATCH', 403);
      if (!actor.emailVerifiedAt)
        throw new DomainError('EMAIL_VERIFICATION_REQUIRED', 403);
      const desired = accept ? 'ACCEPTED' : 'REJECTED';
      if (invite.status === desired)
        return { id: invite.id, status: invite.status };
      if (invite.status !== 'PENDING' || invite.expiresAt <= new Date())
        throw new DomainError('INVITE_UNAVAILABLE');
      const project = requireFound(
        await manager.findOne(Project, {
          ...projectRead,
          where: { id: requireFound(invite.project).id, archivedAt: IsNull() },
        }),
      );
      if (accept) {
        const workspaceMember = await manager.findOne(WorkspaceMember, {
          ...workspaceMemberRead,
          where: {
            workspace: { id: requireFound(project.workspace).id },
            user: { id: userId },
            active: true,
          },
        });
        if (!workspaceMember)
          throw new DomainError('WORKSPACE_MEMBERSHIP_REQUIRED', 403);
        const member = await manager.findOne(ProjectMembership, {
          ...projectMembershipRead,
          where: {
            project: { id: requireFound(invite.project).id },
            user: { id: userId },
          },
        });
        if (member) {
          const role = requireFound(
            await manager.findOne(ProjectRole, {
              ...projectRoleRead,
              where: { id: requireFound(member.role).id },
            }),
          );
          if (role.protected && role.name === 'Owner')
            throw new DomainError('PROTECTED_OWNER');
        }
        await manager.upsert(
          ProjectMembership,
          {
            project: { pkid: project.pkid },
            user: { pkid: actor.pkid },
            role: {
              pkid: requireFound(
                await manager.findOne(ProjectRole, {
                  ...projectRoleRead,
                  where: {
                    id: requireFound(invite.role).id,
                    project: { id: requireFound(invite.project).id },
                  },
                }),
              ).pkid,
            },
            active: true,
            updatedAt: new Date(),
          },
          ['project', 'user'],
        );
      }
      await manager.update(
        ProjectInvite,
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
        projectId: requireFound(invite.project).id,
        eventType: `PROJECT_INVITE_${desired}`,
        resourceType: 'PROJECT_INVITE',
        resourceId: invite.id,
        visibility: 'PROJECT',
      });
      return { id: invite.id, status: desired };
    });
  }

  revoke(userId: string, id: string, inviteId: string) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      const access = await requireProjectAccess(manager, id, userId);
      if (!hasPermission(access.permissions, 'members.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const invite = requireFound(
        await manager.findOne(ProjectInvite, {
          ...projectInviteRead,

          where: { id: inviteId, project: { id: id } },
          lock: {
            mode: 'pessimistic_write',
            tables: ['project_invites'],
          },
        }),
      );
      if (invite.status === 'REVOKED')
        return { id: invite.id, status: invite.status };
      if (invite.status !== 'PENDING')
        throw new DomainError('INVITE_UNAVAILABLE');
      await manager.update(
        ProjectInvite,
        { id: invite.id },
        {
          status: 'REVOKED',
          decidedAt: new Date(),
          revision: invite.revision + 1,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId: id,
        eventType: 'PROJECT_INVITE_REVOKED',
        resourceType: 'PROJECT_INVITE',
        resourceId: invite.id,
        visibility: 'PROJECT',
      });
      return { id: invite.id, status: 'REVOKED' };
    });
  }
}
