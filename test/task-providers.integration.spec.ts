import { lockIdentity, lockProject } from '../src/database/locks.js';
import { requireFound } from '../src/common/errors/domain-error.js';
import { queryRows } from '../src/database/query.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { Storage } from '../src/common/storage/storage.js';
import { User } from '../src/users/entities/user.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { TaskSubmissionDto } from '../src/tasks/dtos/creation/task-submission.dto.js';
import { createTaskSubmission } from '../src/tasks/services/creation/create-task-submission.js';
import { TasksService } from '../src/tasks/services/tasks.service.js';
import { taskProviders } from '../src/tasks/providers/task-providers.js';
import {
  TASK_READS,
  taskReads,
} from '../src/tasks/providers/tasks/task-reads.provider.js';
import {
  TASK_UPDATES,
  taskUpdates,
} from '../src/tasks/providers/updates/task-updates.provider.js';
import {
  TASK_MEMBER_LOCKS,
  taskMemberLocks,
} from '../src/tasks/providers/updates/task-member-locks.provider.js';
import type { TaskReadsOperations } from '../src/tasks/interfaces/providers/task-reads.js';
import type { TaskUpdatesOperations } from '../src/tasks/interfaces/providers/task-updates.js';
import type { TaskMemberLocksOperations } from '../src/tasks/interfaces/providers/task-member-locks.js';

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

function capture(manager: EntityManager) {
  calls.push(manager);
  active.push(manager.queryRunner?.isTransactionActive === true);
}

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
  const created = await createTaskSubmission(
    database,
    new NoFileStorage(),
    projectId,
    owner,
    plainToInstance(TaskSubmissionDto, {
      task: { title: 'Provider task' },
      idempotencyKey: randomUUID(),
    }),
    [],
  );
  taskId = created.receipt.taskId;
  const reads: TaskReadsOperations = {
    ...taskReads,
    readTask: async (...args) => {
      capture(args[0]);
      return taskReads.readTask(...args);
    },
  };
  const locks: TaskMemberLocksOperations = {
    lockTaskMembers: async (...args) => {
      capture(args[0]);
      return taskMemberLocks.lockTaskMembers(...args);
    },
  };
  const updates: TaskUpdatesOperations = {
    applyTaskUpdate: async (...args) => {
      capture(args[0]);
      return taskUpdates.applyTaskUpdate(...args);
    },
  };
  module = await Test.createTestingModule({
    providers: [
      {
        provide: Database,
        useValue: { transaction: database.transaction.bind(database) },
      },
      TasksService,
      ...taskProviders,
    ],
  })
    .overrideProvider(TASK_READS)
    .useValue(reads)
    .overrideProvider(TASK_MEMBER_LOCKS)
    .useValue(locks)
    .overrideProvider(TASK_UPDATES)
    .useValue(updates)
    .compile();
});

afterAll(async () => {
  await module?.close();
  await isolated?.close();
});

it('registers fifteen distinct replaceable capability providers', () => {
  expect(taskProviders).toHaveLength(15);
  expect(new Set(taskProviders.map((provider) => provider.provide)).size).toBe(
    15,
  );
  for (const provider of taskProviders)
    expect(module.get<unknown>(provider.provide)).toBeDefined();
});

it('passes the same active transaction through overridden locking, update and response readers', async () => {
  calls.length = 0;
  active.length = 0;
  const before = await readTaskRecord();
  await module.get(TasksService).updateTask(projectId, taskId, owner, {
    title: 'Updated by injected capability',
    expectedRevision: before.revision,
    idempotencyKey: randomUUID(),
  });
  expect(calls).toHaveLength(3);
  expect(calls.every((manager) => manager === calls[0])).toBe(true);
  expect(active).toEqual([true, true, true]);
  expect((await readTaskRecord()).title).toBe('Updated by injected capability');
});

it('rolls back the task, history, saved result and delivery when an overridden writer fails late', async () => {
  const before = await readTaskRecord();
  const counts = async () =>
    queryRows<{ audit: string; results: string; jobs: string }>(
      isolated.source.manager,
      'select (select count(*)::text from audit_events) as audit,(select count(*)::text from saved_request_results) as results,(select count(*)::text from event_deliveries) as jobs',
    );
  const beforeCounts = await counts();
  const failure: TaskUpdatesOperations = {
    applyTaskUpdate: async (...args) => {
      await taskUpdates.applyTaskUpdate(...args);
      throw new Error('Late injected failure');
    },
  };
  const failing = await Test.createTestingModule({
    providers: [
      {
        provide: Database,
        useValue: { transaction: database.transaction.bind(database) },
      },
      TasksService,
      ...taskProviders,
    ],
  })
    .overrideProvider(TASK_UPDATES)
    .useValue(failure)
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
