import { queryRows } from '../../database/query.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { workspaceAccess } from '../../workspaces/queries/access.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { User } from '../entities/user.entity.js';
import { lockActor } from './session.service.js';
import type { ActorContext } from '../interfaces/actor-context.js';
import type { ProfileDto } from '../dtos/account.dto.js';

function ownProfile(user: User) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    bio: user.bio,
    profession: user.profession,
    specialty: user.specialty,
    discoveryEnabled: user.discoveryEnabled,
    emailVerifiedAt: user.emailVerifiedAt,
    twoFactorEnabled: user.twoFactorEnabled,
    revision: user.revision,
  };
}

@Injectable()
export class ProfileService {
  constructor(@Inject(Database) private readonly database: Database) {}

  me(actor: ActorContext) {
    return this.database.transaction((manager) =>
      manager.findOneOrFail(User, {
        where: { id: actor.userId },
        select: {
          id: true,
          email: true,
          displayName: true,
          bio: true,
          profession: true,
          specialty: true,
          discoveryEnabled: true,
          twoFactorEnabled: true,
          emailVerifiedAt: true,
          revision: true,
        },
      }),
    );
  }

  async update(actor: ActorContext, input: ProfileDto) {
    return this.database.transaction(async (manager) => {
      const user = await lockActor(manager, actor);
      await manager.update(
        User,
        { id: actor.userId },
        {
          ...input,
          revision: user.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: actor.userId,
        eventType: 'PROFILE_UPDATED',
        resourceType: 'USER',
        resourceId: actor.userId,
        visibility: 'SECURITY',
        metadata: { fields: Object.keys(input) },
      });
      return ownProfile(
        await manager.findOneByOrFail(User, { id: actor.userId }),
      );
    });
  }

  discover(
    actor: ActorContext,
    workspaceId: string,
    q: string,
    offset: number,
    limit: number,
  ) {
    return this.database.transaction(async (manager) => {
      const access = await workspaceAccess(manager, workspaceId, actor.userId);
      if (!access.workspace.discoveryEnabled)
        throw new DomainError('DISCOVERY_UNAVAILABLE', 403);
      const escaped = q.replace(/[\\%_]/g, '\\$&');
      return queryRows<{
        id: string;
        displayName: string;
        bio: string | null;
        profession: string | null;
        specialty: string | null;
      }>(
        manager,
        'select id,display_name as "displayName",bio,profession,specialty from users where (discovery_enabled=true or id=$4) and disabled_at is null and display_name ilike $1 order by display_name,id offset $2 limit $3',
        [`%${escaped}%`, offset, limit, actor.userId],
      );
    });
  }
}
