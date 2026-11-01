import { In, type EntityManager } from 'typeorm';
import { User } from '../../../users/entities/user.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';

/** Callers validate current memberships and hold identity locks before assigning. */
export async function taskUserReferences(
  manager: EntityManager,
  userIds: string[],
): Promise<Map<string, User>> {
  if (!userIds.length) return new Map();
  const users = await manager.find(User, {
    select: { id: true, pkid: true },
    where: { id: In([...new Set(userIds)]) },
  });
  const byId = new Map(users.map((user) => [user.id, user]));
  for (const id of userIds) requireFound(byId.get(id));
  return byId;
}
