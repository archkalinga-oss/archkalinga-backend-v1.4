import type { EntityManager } from 'typeorm';
import { lockIdentity, lockProject } from '../../../database/locks.js';

export async function lockActorAndProject(
  manager: EntityManager,
  projectId: string,
  userId: string,
): Promise<void> {
  await lockIdentity(manager, userId);
  await lockProject(manager, projectId);
}
