import type { EntityManager } from 'typeorm';
import { lockIdentity, lockProject } from '../../../database/locks.js';
import { orderedIdentityIds } from '../../helpers/transactions/ordered-identity-ids.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';

/** Lock people in stable order before the project, matching offboarding and role changes. */
export async function lockTaskMembers(
  manager: EntityManager,
  projectId: string,
  userId: string,
  membershipIds: string[] = [],
  assignedUserIds: string[] = [],
): Promise<void> {
  const resolved = await resolveMemberships(manager, projectId, membershipIds);
  for (const id of orderedIdentityIds(userId, resolved, assignedUserIds))
    await lockIdentity(manager, id);
  await lockProject(manager, projectId);
}
