import type { EntityManager } from 'typeorm';
import type { Database } from '../../../database/database.js';
import { lockActorAndProject } from './lock-actor-and-project.js';

export function withLockedProject<T>(
  database: Pick<Database, 'transaction'>,
  projectId: string,
  userId: string,
  operation: (manager: EntityManager) => Promise<T>,
) {
  return database.transaction(async (manager) => {
    await lockActorAndProject(manager, projectId, userId);
    return operation(manager);
  });
}
