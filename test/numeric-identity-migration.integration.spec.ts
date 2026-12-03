import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { applicationEntities } from '../src/database/entities.js';
import { applicationMigrations } from '../src/database/migrations/index.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { Workspace } from '../src/workspaces/entities/workspace.entity.js';
import { WorkspaceRole } from '../src/workspaces/entities/workspace-role.entity.js';
import { populateUuidSchema } from './support/populate-uuid-schema.js';
import { WorkspaceMember } from '../src/workspaces/entities/workspace-member.entity.js';

let container: StartedPostgreSqlContainer;

let source: DataSource;

const userId = randomUUID(),
  workspaceId = randomUUID(),
  roleId = randomUUID(),
  sessionId = randomUUID();

const snapshots = new Map<string, unknown[]>();

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase('archkalinga_v14_identity_test')
    .start();
  source = new DataSource({
    type: 'postgres',
    url: container.getConnectionUri(),
    entities: [...applicationEntities],
    migrations: applicationMigrations.slice(0, 9),
    synchronize: false,
    migrationsRun: false,
    migrationsTableName: 'typeorm_migrations',
  });
  await source.initialize();
  await source.runMigrations({ transaction: 'all' });
  await source.transaction((manager) =>
    populateUuidSchema(manager, userId, workspaceId, roleId, sessionId),
  );
  const tables = (await source.query(
    "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name<>'typeorm_migrations'",
  )) as { table_name: string }[];
  for (const table of tables)
    snapshots.set(
      table.table_name,
      await source.query(
        `select to_jsonb(row) as value from public.${table.table_name} row order by id`,
      ),
    );
  await source.destroy();
  source = new DataSource({
    type: 'postgres',
    url: container.getConnectionUri(),
    entities: [...applicationEntities],
    migrations: [...applicationMigrations],
    synchronize: false,
    migrationsRun: false,
    migrationsTableName: 'typeorm_migrations',
  });
  await source.initialize();
  await source.runMigrations({ transaction: 'all' });
});

afterAll(async () => {
  if (source?.isInitialized) await source.destroy();
  await container?.stop();
});

it('preserves every original UUID row, relationship and stored JSON through explicit read-only projections', async () => {
  expect(snapshots.size).toBe(41);
  expect([...snapshots.values()].every((rows) => rows.length > 0)).toBe(true);
  expect(source.entityMetadatas).toHaveLength(41);
  for (const [table, before] of snapshots) {
    const original =
      table === 'change_requests'
        ? before.map((row) => {
            if (
              !row ||
              typeof row !== 'object' ||
              !('value' in row) ||
              !row.value ||
              typeof row.value !== 'object'
            )
              throw new Error('INVALID_SNAPSHOT');
            const value = { ...row.value };
            Reflect.deleteProperty(value, 'status');
            return { value };
          })
        : before;
    expect(
      await source.query(
        `select ${table === 'task_assignees' ? "to_jsonb(row) - 'status' - 'revision' - 'decided_at'" : table === 'change_requests' ? "to_jsonb(row) - 'status'" : 'to_jsonb(row)'} as value from public.${table === 'checklist_entries' ? 'checklists' : table}_uuid_rows row order by id`,
      ),
    ).toEqual(original);
  }
  expect(
    await source.query('select status,legacy_status from change_requests'),
  ).toEqual([{ status: 'OPEN', legacy_status: 'NEW' }]);
  expect(
    await source.query(
      'select status,revision,decided_at from task_assignees_uuid_rows',
    ),
  ).toEqual([{ status: 'PENDING', revision: 1, decided_at: null }]);
  const primary = (await source.query(
    "select count(*)::int as count from information_schema.table_constraints tc join information_schema.key_column_usage k using(constraint_catalog,constraint_schema,constraint_name) where tc.table_schema='public' and tc.constraint_type='PRIMARY KEY' and k.column_name='pkid'",
  )) as { count: number }[];
  expect(primary[0]?.count).toBe(41);
  const uuidForeign = (await source.query(
    "select count(*)::int as count from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey) where c.contype='f' and c.connamespace='public'::regnamespace and a.atttypid='uuid'::regtype",
  )) as { count: number }[];
  expect(uuidForeign[0]?.count).toBe(0);
});

it('resolves public UUID conditions and persists a relation using the internal primary key', async () => {
  const user = await source.manager.findOneByOrFail(User, { id: userId });
  expect(user.pkid).toEqual(expect.any(Number));
  const current = await source.manager.findOneOrFail(UserSession, {
    where: { id: sessionId, user: { id: userId } },
    relations: { user: true },
    select: { id: true, pkid: true, user: { id: true, pkid: true } },
  });
  expect(current.user?.id).toBe(userId);
  expect(current.user?.pkid).toBe(user.pkid);
  const session = new UserSession();
  Object.assign(session, {
    user,
    refreshTokenHash: 'new-private-refresh',
    expiresAt: new Date(Date.now() + 60000),
  });
  await source.manager.save(session);
  const found = await source.manager.findOneOrFail(UserSession, {
    where: { id: session.id },
    relations: { user: true },
    select: { id: true, pkid: true, user: { id: true, pkid: true } },
  });
  expect(found.user?.id).toBe(userId);
  expect(found.user?.pkid).toBe(user.pkid);
  expect(found.id).toMatch(/^[0-9a-f-]{36}$/);
  const workspace = await source.manager.findOneByOrFail(Workspace, {
      id: workspaceId,
    }),
    role = await source.manager.findOneByOrFail(WorkspaceRole, { id: roleId });
  const member = new WorkspaceMember();
  Object.assign(member, { workspace, user, role });
  await expect(source.manager.save(member)).rejects.toMatchObject({
    code: '23505',
  });
});

it('keeps UUID projections read only and allows row locks to target their physical owners', async () => {
  await expect(
    source.query(
      `update users_uuid_rows set display_name='Should not change' where id=$1`,
      [userId],
    ),
  ).rejects.toMatchObject({ code: '55000' });
  await source.transaction((manager) =>
    manager.query('select id from users_uuid_rows where id=$1 for share', [
      userId,
    ]),
  );
  await expect(
    source.query('update users set id=$1 where id=$2', [randomUUID(), userId]),
  ).rejects.toMatchObject({ code: '23514' });
});

it('retains accepted evidence, immutable results and deferred workflow guards after conversion', async () => {
  for (const [table, field] of [
    ['task_document_revisions', 'name'],
    ['checklist_submission_evidence', 'display_name'],
    ['checklist_review_notes', 'body'],
  ]) {
    await expect(
      source.query(`update ${table} set ${field}='Must fail'`),
    ).rejects.toMatchObject({ code: '23514' });
  }
  await expect(
    source.query("update saved_request_results set result='{}'::jsonb"),
  ).rejects.toMatchObject({ code: '23514' });
  await expect(
    source.query(
      "update task_schedule_calculation_runs set input_snapshot='{}'::jsonb",
    ),
  ).rejects.toMatchObject({ code: '23514' });
  await expect(
    source.query(
      "update checklist_submissions set decision_reason='Must fail'",
    ),
  ).rejects.toMatchObject({ code: '23514' });
  await expect(
    source.transaction(async (manager) => {
      await manager.query(
        "update checklists set effective_stage='DONE',status_pkid=(select pkid from project_statuses where stage='DONE' and project_pkid=checklists.project_pkid) where effective_stage='TODO'",
      );
    }),
  ).rejects.toMatchObject({ code: '23514' });
  const unchanged = (await source.query(
    "select effective_stage from checklists where effective_stage='TODO'",
  )) as object[];
  expect(unchanged).toHaveLength(1);
});

it('keeps tenant relationship isolation and sequence-backed identities without changing public UUIDs', async () => {
  const user = await source.manager.findOneByOrFail(User, { id: userId });
  const workspace = new Workspace();
  Object.assign(workspace, { name: 'Foreign workspace', createdBy: user });
  await source.manager.save(workspace);
  const role = new WorkspaceRole();
  Object.assign(role, { name: 'Foreign role', workspace });
  await source.manager.save(role);
  const member = await source.manager.findOneByOrFail(WorkspaceMember, {
    workspace: { id: workspaceId },
    user: { id: userId },
  });
  await expect(
    source.manager.update(WorkspaceMember, { id: member.id }, { role }),
  ).rejects.toMatchObject({ code: '23503' });
  expect(
    (
      await source.manager.findOneOrFail(WorkspaceMember, {
        where: { id: member.id },
        relations: { role: true },
        select: { role: { id: true } },
      })
    ).role?.id,
  ).toBe(roleId);
  const later = new User();
  Object.assign(later, {
    email: 'later@example.test',
    displayName: 'Later',
    passwordHash: 'test-only-private-hash',
  });
  await source.manager.save(later);
  expect(later.pkid).toBeGreaterThan(user.pkid);
  expect(later.id).not.toBe(userId);
  await expect(
    source.query(
      'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
      [userId, 'duplicate@example.test', 'Duplicate', 'fixture'],
    ),
  ).rejects.toMatchObject({ code: '23505' });
});

it('rolls a late populated conversion failure back without changing any original row or UUID relationship', async () => {
  const disposable = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase('archkalinga_v14_identity_rollback')
    .start();
  let connection = new DataSource({
    type: 'postgres',
    url: disposable.getConnectionUri(),
    entities: [...applicationEntities],
    migrations: applicationMigrations.slice(0, 9),
    synchronize: false,
    migrationsRun: false,
    migrationsTableName: 'typeorm_migrations',
  });
  try {
    await connection.initialize();
    await connection.runMigrations({ transaction: 'all' });
    await connection.transaction((manager) =>
      populateUuidSchema(manager, userId, workspaceId, roleId, sessionId),
    );
    const before = new Map<string, unknown[]>();
    for (const table of snapshots.keys())
      before.set(
        table,
        await connection.query(
          `select to_jsonb(row) as value from ${table} row order by id`,
        ),
      );
    await connection.query(
      'create view users_uuid_rows as select id from users',
    );
    await connection.destroy();
    connection = new DataSource({
      type: 'postgres',
      url: disposable.getConnectionUri(),
      entities: [...applicationEntities],
      migrations: [...applicationMigrations],
      synchronize: false,
      migrationsRun: false,
      migrationsTableName: 'typeorm_migrations',
    });
    await connection.initialize();
    await expect(
      connection.runMigrations({ transaction: 'all' }),
    ).rejects.toMatchObject({ code: '42P07' });
    for (const [table, rows] of before)
      expect(
        await connection.query(
          `select to_jsonb(row) as value from ${table} row order by id`,
        ),
      ).toEqual(rows);
    expect(
      await connection.query(
        "select column_name from information_schema.columns where table_schema='public' and column_name='pkid'",
      ),
    ).toHaveLength(0);
    expect(
      await connection.query('select * from typeorm_migrations'),
    ).toHaveLength(9);
    const states = (await connection.query(
      'select tgenabled from pg_trigger where not tgisinternal',
    )) as { tgenabled: string }[];
    expect(states.every((trigger) => trigger.tgenabled === 'O')).toBe(true);
  } finally {
    if (connection.isInitialized) await connection.destroy();
    await disposable.stop();
  }
});
