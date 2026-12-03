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
import { Checklist } from '../src/tasks/entities/checklist.entity.js';
import { populateUuidSchema } from './support/populate-uuid-schema.js';

let container: StartedPostgreSqlContainer;

let source: DataSource;

let originalRows: unknown;

let originalReferences: unknown;

function connection(migrationCount: number): DataSource {
  return new DataSource({
    type: 'postgres',
    url: container.getConnectionUri(),
    entities: [...applicationEntities],
    migrations: applicationMigrations.slice(0, migrationCount),
    migrationsTableName: 'typeorm_migrations',
    synchronize: false,
    migrationsRun: false,
  });
}

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase('archkalinga_v14_checklists_rename')
    .start();
  source = connection(9);
  await source.initialize();
  await source.runMigrations({ transaction: 'all' });
  await source.transaction((manager) =>
    populateUuidSchema(
      manager,
      randomUUID(),
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ),
  );
  await source.destroy();
  source = connection(10);
  await source.initialize();
  await source.runMigrations({ transaction: 'all' });
  originalRows = await source.query(
    'select to_jsonb(row) as value from checklist_entries row order by id',
  );
  originalReferences = await source.query(
    "select oid,conname,pg_get_constraintdef(oid) as definition from pg_constraint where confrelid='checklist_entries'::regclass order by oid",
  );
  await source.destroy();
  source = connection(applicationMigrations.length);
  await source.initialize();
  await source.runMigrations({ transaction: 'all' });
});

afterAll(async () => {
  if (source?.isInitialized) await source.destroy();
  await container?.stop();
});

it('renames populated storage and projection without changing rows, relationships or the table count', async () => {
  expect(
    await source.query(
      'select to_jsonb(row) as value from checklists row order by id',
    ),
  ).toEqual(originalRows);
  expect(
    await source.query(
      "select count(*)::int as count from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name<>'typeorm_migrations'",
    ),
  ).toEqual([{ count: 41 }]);
  expect(
    await source.query(
      "select to_regclass('public.checklist_entries') as old_table,to_regclass('public.checklist_entries_uuid_rows') as old_view",
    ),
  ).toEqual([{ old_table: null, old_view: null }]);
  const references: unknown = await source.query(
    "select oid,conname,pg_get_constraintdef(oid) as definition from pg_constraint where confrelid='checklists'::regclass order by oid",
  );
  expect(JSON.stringify(references)).toBe(
    JSON.stringify(originalReferences).replaceAll(
      'checklist_entries',
      'checklists',
    ),
  );
  const entries = await source.manager.find(Checklist, {
    relations: { task: true, project: true },
    select: {
      id: true,
      pkid: true,
      task: { id: true, pkid: true },
      project: { id: true, pkid: true },
    },
  });
  expect(entries.length).toBeGreaterThan(0);
  expect(entries.every((entry) => entry.task?.id && entry.project?.id)).toBe(
    true,
  );
});

it('retains read-only projections and deferred workflow enforcement', async () => {
  await expect(
    source.query("update checklists_uuid_rows set title='forbidden'"),
  ).rejects.toMatchObject({ code: '55000' });
  await expect(
    source.transaction(async (manager) => {
      await manager.query(
        "update checklists set effective_stage='DONE',status_pkid=(select pkid from project_statuses where project_pkid=checklists.project_pkid and canonical and stage='DONE') where effective_stage='TODO'",
      );
    }),
  ).rejects.toMatchObject({ code: '23514' });
});

it('reverses and reapplies untouched routing, app-wide offers, consent and the rename without changing populated rows or trigger behavior', async () => {
  await source.undoLastMigration({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  await source.undoLastMigration({ transaction: 'all' });
  expect(
    await source.query(
      'select to_jsonb(row) as value from checklist_entries row order by id',
    ),
  ).toEqual(originalRows);
  await expect(
    source.transaction(async (manager) => {
      await manager.query(
        "update checklist_entries set effective_stage='DONE',status_pkid=(select pkid from project_statuses where project_pkid=checklist_entries.project_pkid and canonical and stage='DONE') where effective_stage='TODO'",
      );
    }),
  ).rejects.toMatchObject({ code: '23514' });
  await source.runMigrations({ transaction: 'all' });
  expect(
    await source.query(
      'select to_jsonb(row) as value from checklists row order by id',
    ),
  ).toEqual(originalRows);
});
