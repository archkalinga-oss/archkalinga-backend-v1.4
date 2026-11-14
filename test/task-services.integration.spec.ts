import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import type { BeforeQueryEvent, EntityManager } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { requireFound } from '../src/common/errors/domain-error.js';
import { Storage } from '../src/common/storage/storage.js';
import { Database } from '../src/database/database.js';
import { lockIdentity, lockProject } from '../src/database/locks.js';
import { queryRows } from '../src/database/query.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { TaskSubmissionDto } from '../src/tasks/dtos/tasks/task-submission.dto.js';
import { Task } from '../src/tasks/entities/task.entity.js';
import { TaskCreationService } from '../src/tasks/services/tasks/task-creation.service.js';
import { TaskFormService } from '../src/tasks/services/tasks/task-form.service.js';
import { TaskUpdateService } from '../src/tasks/services/tasks/task-update.service.js';
import { TasksService } from '../src/tasks/services/tasks/tasks.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { isolatedDatabase } from './support/isolated-database.js';

class NoFileStorage extends Storage {
  override async put(): Promise<void> {
    throw new Error('Unexpected file upload');
  }

  override async remove(): Promise<void> {
    throw new Error('Unexpected file removal');
  }
}

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let database: Database;

let module: TestingModule;

let projectId: string;

let taskId: string;

const owner = randomUUID();

const calls: EntityManager[] = [];

const active: boolean[] = [];

let observing = false;

async function readTaskRecord() {
  return requireFound(
    (
      await queryRows<{ title: string; revision: number }>(
        isolated.source.manager,
        'select title,revision from tasks where id=$1',
        [taskId],
      )
    )[0],
  );
}

beforeAll(async () => {
  isolated = await isolatedDatabase();
  database = new Database();
  Object.defineProperty(database, 'dataSource', { value: isolated.source });
  await isolated.source.manager.insert(User, {
    id: owner,
    email: 'task-provider@example.test',
    displayName: 'Provider owner',
    passwordHash: 'unused',
  });
  const workspace = await new WorkspacesService(database).create(owner, {
    name: 'Provider workspace',
  });
  const project = await new ProjectsService(database).create(
    owner,
    workspace.id,
    { name: 'Provider project', timezone: 'UTC' },
  );
  projectId = project.id;
  const created = await new TaskCreationService(
    database,
    new NoFileStorage(),
  ).createTask(
    projectId,
    owner,
    plainToInstance(TaskSubmissionDto, {
      task: { title: 'Provider task' },
      idempotencyKey: randomUUID(),
    }),
    [],
  );
  taskId = created.receipt.taskId;
  isolated.source.subscribers.push({
    beforeQuery(event: BeforeQueryEvent<Task>) {
      if (
        !observing ||
        /^(START TRANSACTION|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT)/i.test(
          event.query,
        )
      )
        return;
      calls.push(event.queryRunner.manager);
      active.push(event.queryRunner.isTransactionActive);
    },
  });
  module = await Test.createTestingModule({
    providers: [
      {
        provide: Database,
        useValue: { transaction: database.transaction.bind(database) },
      },
      { provide: Storage, useValue: new NoFileStorage() },
      TasksService,
      TaskCreationService,
      TaskUpdateService,
      TaskFormService,
    ],
  }).compile();
});

afterAll(async () => {
  await module?.close();
  await isolated?.close();
});

it('registers ordinary injectable task services with explicit infrastructure dependencies', () => {
  for (const service of [
    TasksService,
    TaskCreationService,
    TaskUpdateService,
    TaskFormService,
  ])
    expect(module.get(service)).toBeInstanceOf(service);
});

it('uses one active transaction for locking, writes, history and response reads', async () => {
  calls.length = 0;
  active.length = 0;
  const before = await readTaskRecord();
  observing = true;
  try {
    await module.get(TasksService).updateTask(projectId, taskId, owner, {
      title: 'Updated through injected service',
      expectedRevision: before.revision,
      idempotencyKey: randomUUID(),
    });
  } finally {
    observing = false;
  }
  expect(calls.length).toBeGreaterThan(3);
  expect(calls.every((manager) => manager === calls[0])).toBe(true);
  expect(active.every(Boolean)).toBe(true);
  expect((await readTaskRecord()).title).toBe(
    'Updated through injected service',
  );
});

it('rolls back the task, history, saved result and delivery when the injected transaction fails late', async () => {
  const before = await readTaskRecord();
  const counts = async () =>
    queryRows<{ audit: string; results: string; jobs: string }>(
      isolated.source.manager,
      'select (select count(*)::text from audit_events) as audit,(select count(*)::text from saved_request_results) as results,(select count(*)::text from event_deliveries) as jobs',
    );
  const beforeCounts = await counts();
  class LateFailureDatabase extends Database {
    override transaction<T>(
      operation: (manager: EntityManager) => Promise<T>,
    ): Promise<T> {
      return database.transaction(async (manager) => {
        await operation(manager);
        throw new Error('Late injected failure');
      });
    }
  }
  const failing = await Test.createTestingModule({
    providers: [
      {
        provide: Database,
        useValue: { transaction: database.transaction.bind(database) },
      },
      TasksService,
    ],
  })
    .overrideProvider(Database)
    .useClass(LateFailureDatabase)
    .compile();
  try {
    await expect(
      failing.get(TasksService).updateTask(projectId, taskId, owner, {
        title: 'Must roll back',
        expectedRevision: before.revision,
        idempotencyKey: randomUUID(),
      }),
    ).rejects.toThrow('Late injected failure');
    const after = await readTaskRecord();
    expect({ title: after.title, revision: after.revision }).toEqual({
      title: before.title,
      revision: before.revision,
    });
    expect(await counts()).toEqual(beforeCounts);
  } finally {
    await failing.close();
  }
});

it('task reads acquire identity before project when another actor transaction owns the user lock', async () => {
  const actor = isolated.source.createQueryRunner();
  await actor.connect();
  await actor.startTransaction();
  let read: Promise<unknown> | undefined;
  try {
    await lockIdentity(actor.manager, owner);
    read = module.get(TasksService).listTasks(projectId, owner, {
      offset: 0,
      limit: 30,
      sortBy: 'rank',
      sortOrder: 'asc',
    });
    // Give the other transaction time to reach its first lock. Previously it
    // held the project and waited for this user, creating a lock-order cycle.
    await new Promise((resolve) => setTimeout(resolve, 100));
    await lockProject(actor.manager, projectId);
    await actor.commitTransaction();
    await expect(read).resolves.toHaveProperty('items');
  } finally {
    if (actor.isTransactionActive) await actor.rollbackTransaction();
    await actor.release();
    if (read) await read.catch(() => undefined);
  }
});
