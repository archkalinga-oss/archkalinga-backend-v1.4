import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { applicationEntities } from '../src/database/entities.js';
import { randomUUID } from 'node:crypto';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

beforeAll(async () => {
  database = await isolatedDatabase();
});

afterAll(async () => {
  await database?.close();
});

it('migrates exactly 41 explicit application tables plus separate migration bookkeeping', async () => {
  const tables: unknown = await database.source.query(
    "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name",
  );
  expect(Array.isArray(tables)).toBe(true);
  expect(tables).toHaveLength(42);
  expect(applicationEntities).toHaveLength(41);
  const metadata = database.source.entityMetadatas;
  expect(metadata).toHaveLength(41);
  expect(new Set(metadata.map((entity) => entity.tableName)).size).toBe(41);
  const implicit = metadata.filter((entity) => entity.tableType === 'junction');
  expect(implicit).toHaveLength(0);
  expect(
    metadata.every(
      (entity) =>
        entity.primaryColumns.length === 1 &&
        entity.primaryColumns[0]?.propertyName === 'pkid',
    ),
  ).toBe(true);
  const projections: unknown = await database.source.query(
    "select table_name from information_schema.views where table_schema='public' and table_name like '%_uuid_rows'",
  );
  expect(projections).toHaveLength(41);
  const migrations: unknown = await database.source.query(
    'select * from typeorm_migrations',
  );
  expect(migrations).toHaveLength(13);
});

it('keeps schema sync and automatic migrations disabled', () => {
  expect(database.source.options.synchronize).toBe(false);
  expect(database.source.options.migrationsRun).toBe(false);
});

it('rolls every write back when a later relationship constraint fails', async () => {
  const id = randomUUID();
  await expect(
    database.source.transaction(async (manager) => {
      await manager.query(
        'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
        [id, `${id}@example.test`, 'Rollback user', 'fixture'],
      );
      await manager.query(
        'insert into user_sessions(user_pkid,refresh_token_hash,expires_at) values((select pkid from users where id=$1),$2,now())',
        [randomUUID(), 'fixture'],
      );
    }),
  ).rejects.toThrow();
  expect(
    await database.source.query('select id from users where id=$1', [id]),
  ).toHaveLength(0);
});

it('preserves foreign keys, accepted history immutability and deferred consistency triggers', async () => {
  const constraints: unknown = await database.source.query(
    "select conname from pg_constraint where contype='f' and connamespace='public'::regnamespace",
  );
  expect(Array.isArray(constraints) && constraints.length > 50).toBe(true);
  const triggers: unknown = await database.source.query(
    'select tgname from pg_trigger where not tgisinternal and tgconstraint<>0',
  );
  expect(Array.isArray(triggers) && triggers.length > 0).toBe(true);
  const functions: unknown = await database.source.query(
    "select proname from pg_proc join pg_namespace n on n.oid=pronamespace where n.nspname='public' and proname = 'reject_history_change'",
  );
  expect(Array.isArray(functions) && functions.length > 0).toBe(true);
});
