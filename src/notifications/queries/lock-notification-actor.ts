import type { EntityManager } from 'typeorm';
import type { ActorContext } from '../../users/interfaces/actor-context.js';
import { queryRows } from '../../database/query.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { lockIdentity } from '../../database/locks.js';

export async function lockNotificationActor(
  manager: EntityManager,
  actor: ActorContext,
): Promise<void> {
  await lockIdentity(manager, actor.userId);
  const rows = await queryRows(
    manager,
    `select s.id from user_sessions_uuid_rows s join users_uuid_rows u on u.id=s.user_id and u.disabled_at is null where s.id=$1 and s.user_id=$2 and s.revoked_at is null and s.expires_at>now() and s.token_generation=u.token_generation`,
    [actor.sessionId, actor.userId],
  );
  if (!rows.length) throw new DomainError('SESSION_REVOKED', 401);
}
