import type { EntityManager } from 'typeorm';

/** PostgreSQL results cross the driver boundary as unknown, never an untyped repository. */
export async function queryRows<T extends object>(
  manager: EntityManager,
  sql: string,
  parameters: unknown[] = [],
): Promise<T[]> {
  const result: unknown = await manager.query(sql, parameters);
  if (!Array.isArray(result)) throw new Error('Expected PostgreSQL rows');
  // PostgreSQL QueryRunner returns [rows, affectedCount] for UPDATE/DELETE.
  const rows: unknown[] =
    result.length === 2 &&
    Array.isArray(result[0]) &&
    typeof result[1] === 'number'
      ? result[0]
      : result;
  if (
    rows.some(
      (row) => typeof row !== 'object' || row === null || Array.isArray(row),
    )
  )
    throw new Error('Expected PostgreSQL row objects');
  return rows as T[];
}

export async function lockProject(
  manager: EntityManager,
  projectId: string,
): Promise<void> {
  await manager.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `project:${projectId}`,
  ]);
}
