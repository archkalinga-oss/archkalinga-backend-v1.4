import type { EntityManager } from 'typeorm';

export async function lockProject(
  manager: EntityManager,
  projectId: string,
): Promise<void> {
  await manager.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `project:${projectId}`,
  ]);
}

export async function lockIdentity(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  await manager.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `identity:${userId}`,
  ]);
  await manager.query('select id from users where id=$1 for update', [userId]);
}
