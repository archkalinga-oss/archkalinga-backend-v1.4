import { startHttpTestApplication } from './support/start-http-test-application.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { signToken } from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';
import type { Storage } from '../src/common/storage/storage.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

let token: string;

let projectId: string;

let membershipId: string;

const owner = randomUUID(),
  session = randomUUID();

const staged: string[] = [];

beforeAll(async () => {
  isolated = await isolatedDatabase();
  process.env.DATABASE_URL = isolated.container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  await isolated.source.manager.insert(User, {
    id: owner,
    email: 'readiness-regression@example.test',
    displayName: 'Readiness fixture',
    passwordHash: 'unused',
  });
  await isolated.source.manager.insert(UserSession, {
    id: session,
    user: await isolated.source.manager.findOneByOrFail(User, { id: owner }),
    refreshTokenHash: 'unused',
    expiresAt: new Date(Date.now() + 300000),
  });
  const workspace = await new WorkspacesService(db).create(owner, {
    name: 'Readiness regressions',
  });
  const project = await new ProjectsService(db).create(owner, workspace.id, {
    name: 'Task APIs',
    timezone: 'UTC',
  });
  projectId = project.id;
  membershipId = (
    await isolated.source.manager.findOneByOrFail(ProjectMembership, {
      project: { id: projectId },
      user: { id: owner },
    })
  ).id;
  token = await signToken(
    { sub: owner, sid: session, kind: 'access', generation: 0 },
    readEnvironment(),
  );
  const storagePath = '../dist/common/storage/storage.js';
  const storageModule: unknown = await import(storagePath);
  if (
    !storageModule ||
    typeof storageModule !== 'object' ||
    !('Storage' in storageModule) ||
    typeof storageModule.Storage !== 'function'
  )
    throw new Error('Build storage first');
  const storageType = storageModule.Storage as typeof Storage;
  vi.spyOn(storageType.prototype, 'put').mockImplementation(async (key) => {
    staged.push(key);
  });
  vi.spyOn(storageType.prototype, 'remove').mockResolvedValue(undefined);
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Build first');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
  await isolated?.close();
  vi.restoreAllMocks();
});

const path = () => `/projects/${projectId}`;

const wizard = (data: Record<string, unknown>) =>
  request(app.getHttpServer())
    .post(`${path()}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({ idempotencyKey: randomUUID(), ...data });

async function dependency(kind: 'task' | 'checklist') {
  if (kind === 'task') {
    const a = await wizard({ task: { title: 'Predecessor' } }).expect(201);
    await wizard({
      task: { title: 'Successor' },
      taskDependencies: [
        { predecessorTaskId: a.body.receipt.taskId, type: 'FS' },
      ],
    }).expect(201);
  } else {
    await wizard({
      task: { title: 'Checklist edges' },
      checklists: [
        { localId: 'a', title: 'Before' },
        { localId: 'b', title: 'After' },
      ],
      dependencies: [{ predecessor: 'a', successor: 'b', type: 'FS' }],
    }).expect(201);
  }
  const graph = await request(app.getHttpServer())
    .get(`${path()}/dependencies`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  const calendar = await request(app.getHttpServer())
    .get(`${path()}/schedule/calendar`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  return {
    id: String(
      (kind === 'task' ? graph.body.tasks : graph.body.checklist).at(-1).id,
    ),
    input: {
      expectedRevision: Number(calendar.body.inputRevision),
      idempotencyKey: randomUUID(),
    },
  };
}

it.each(['task', 'checklist'] as const)(
  'deletes %s dependencies atomically and replays the original request',
  async (kind) => {
    const edge = await dependency(kind);
    const route = `${path()}/schedule/dependencies/${kind}/${edge.id}`;
    const first = await request(app.getHttpServer())
      .delete(route)
      .auth(token, { type: 'bearer' })
      .send(edge.input)
      .expect(200);
    const replay = await request(app.getHttpServer())
      .delete(route)
      .auth(token, { type: 'bearer' })
      .send(edge.input)
      .expect(200);
    expect(replay.body).toEqual({ ...first.body, replayed: true });
    const graph = await request(app.getHttpServer())
      .get(`${path()}/dependencies`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(
      (kind === 'task' ? graph.body.tasks : graph.body.checklist).some(
        (item: { id: string }) => item.id === edge.id,
      ),
    ).toBe(false);
  },
);

it('rolls back dependency removal and permits retry after a late delivery failure', async () => {
  const edge = await dependency('task');
  const route = `${path()}/schedule/dependencies/task/${edge.id}`;
  const before = await isolated.source.query(
    'select current_schedule_run_pkid,schedule_input_revision from projects where id=$1',
    [projectId],
  );
  await isolated.source.query(
    "create function reject_readiness_delivery() returns trigger language plpgsql as $$ begin if NEW.event_type='DEPENDENCY_REMOVED' then raise exception 'Late readiness failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_readiness_delivery before insert on event_deliveries for each row execute function reject_readiness_delivery()',
  );
  try {
    await request(app.getHttpServer())
      .delete(route)
      .auth(token, { type: 'bearer' })
      .send(edge.input)
      .expect(500);
    expect(
      await isolated.source.query(
        'select id from task_dependencies where id=$1',
        [edge.id],
      ),
    ).toHaveLength(1);
    expect(
      await isolated.source.query(
        'select current_schedule_run_pkid,schedule_input_revision from projects where id=$1',
        [projectId],
      ),
    ).toEqual(before);
  } finally {
    await isolated.source.query(
      'drop trigger reject_readiness_delivery on event_deliveries',
    );
    await isolated.source.query('drop function reject_readiness_delivery()');
  }
  await request(app.getHttpServer())
    .delete(route)
    .auth(token, { type: 'bearer' })
    .send(edge.input)
    .expect(200);
});

it('accepts the same valid large wizard payload as JSON and multipart', async () => {
  const payload = {
    task: { title: 'Large wizard' },
    checklists: Array.from({ length: 12 }, (_, i) => ({
      localId: `entry_${i}`,
      title: `Entry ${i}`,
      description: 'x'.repeat(9000),
    })),
  };
  expect(Buffer.byteLength(JSON.stringify(payload))).toBeGreaterThan(102400);
  const json = await wizard(payload).expect(201);
  const multi = await request(app.getHttpServer())
    .post(`${path()}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .field(
      'payload',
      JSON.stringify({ idempotencyKey: randomUUID(), ...payload }),
    )
    .expect(201);
  expect(
    json.body.current.checklist.map(
      (entry: { description: string }) => entry.description,
    ),
  ).toEqual(
    multi.body.current.checklist.map(
      (entry: { description: string }) => entry.description,
    ),
  );
  const source = await wizard({
    task: { title: 'Alias source', assigneeMembershipIds: [membershipId] },
    checklists: [{ localId: 'source', title: 'Source' }],
  }).expect(201);
  await request(app.getHttpServer())
    .post(`${path()}/tasks/${source.body.receipt.taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const entry = source.body.current.checklist[0];
  const alias = await request(app.getHttpServer())
    .post(`${path()}/checklist/${entry.id}/branch`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      ...payload,
      branchFrom: {
        checklistItemId: entry.id,
        expectedRevision: entry.revision,
      },
    })
    .expect(201);
  expect(alias.body.current.checklist).toHaveLength(payload.checklists.length);
});

it('keeps wizard JSON limits explicit without widening ordinary endpoint limits', async () => {
  const oversized =
    ' '.repeat(2 * 1024 * 1024) +
    JSON.stringify({
      idempotencyKey: randomUUID(),
      task: { title: 'Too large' },
    });
  await request(app.getHttpServer())
    .post(`${path()}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .type('json')
    .send(oversized)
    .expect(413);
  await request(app.getHttpServer())
    .post('/identity/accounts/signup')
    .send({
      email: 'large@example.test',
      password: 'x'.repeat(110000),
      displayName: 'Too large',
    })
    .expect(413);
});

it('rejects empty branches on both routes without changing source work, then branches and replays valid work', async () => {
  const source = await wizard({
    task: { title: 'Branch source', assigneeMembershipIds: [membershipId] },
    checklists: [{ localId: 'source', title: 'Source work' }],
  }).expect(201);
  await request(app.getHttpServer())
    .post(`${path()}/tasks/${source.body.receipt.taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const entry = source.body.current.checklist[0];
  await wizard({
    task: { title: 'Empty child' },
    branchFrom: { checklistItemId: entry.id, expectedRevision: entry.revision },
  }).expect(400);
  const branch = {
    idempotencyKey: randomUUID(),
    task: { title: 'Independent branch' },
    branchFrom: { checklistItemId: entry.id, expectedRevision: entry.revision },
    checklists: [{ localId: 'work', title: 'Executable child' }],
  };
  const route = `${path()}/checklist/${entry.id}/branch`;
  await request(app.getHttpServer())
    .post(route)
    .auth(token, { type: 'bearer' })
    .send({ ...branch, checklists: [] })
    .expect(400);
  const unchanged = await request(app.getHttpServer())
    .get(`${path()}/tasks/${source.body.receipt.taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(unchanged.body.children).toEqual([]);
  expect(unchanged.body.checklist[0].linkedChildTaskId).toBeNull();
  const first = await request(app.getHttpServer())
    .post(route)
    .auth(token, { type: 'bearer' })
    .send(branch)
    .expect(201);
  const replay = await request(app.getHttpServer())
    .post(route)
    .auth(token, { type: 'bearer' })
    .send(branch)
    .expect(201);
  expect(replay.body.receipt.taskId).toBe(first.body.receipt.taskId);
});

it('excludes deleted checklist status matches consistently in task list, tree and board', async () => {
  const title = `Status ${randomUUID()}`;
  const created = await wizard({
    task: { title },
    checklists: [{ localId: 'marker', title }],
  }).expect(201);
  const entry = created.body.current.checklist[0];
  await request(app.getHttpServer())
    .patch(`${path()}/checklist/${entry.id}`)
    .auth(token, { type: 'bearer' })
    .send({ expectedRevision: entry.revision, deleted: true })
    .expect(200);
  for (const route of ['tasks', 'views/tree', 'views/board']) {
    const result = await request(app.getHttpServer())
      .get(`${path()}/${route}`)
      .query({ statusId: entry.statusId, search: title })
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(result.body.items).toEqual([]);
  }
  const active = await wizard({
    task: { title },
    checklists: [{ localId: 'active', title }],
  }).expect(201);
  const list = await request(app.getHttpServer())
    .get(`${path()}/tasks`)
    .query({ statusId: entry.statusId, search: title })
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(list.body.items.map((item: { id: string }) => item.id)).toEqual([
    active.body.receipt.taskId,
  ]);
});

it.each([
  { task: { title: 'Fractional duration', durationDays: 0.5 } },
  {
    task: { title: 'Fractional checklist' },
    checklists: [{ localId: 'one', title: 'Work', durationDays: 0.5 }],
  },
  {
    task: { title: 'Fractional lag' },
    checklists: [
      { localId: 'one', title: 'Before' },
      { localId: 'two', title: 'After' },
    ],
    dependencies: [
      { predecessor: 'one', successor: 'two', type: 'FS', lagDays: 0.5 },
    ],
  },
  {
    task: { title: 'Fractional external lag' },
    taskDependencies: [
      { predecessorTaskId: randomUUID(), type: 'FS', lagDays: 0.5 },
    ],
  },
])(
  'rejects fractional wizard values at validation before file staging: $task.title',
  async (payload) => {
    const before = staged.length;
    await request(app.getHttpServer())
      .post(`${path()}/task-submissions`)
      .auth(token, { type: 'bearer' })
      .field(
        'payload',
        JSON.stringify({
          idempotencyKey: randomUUID(),
          ...payload,
          starterDocuments: [
            { name: 'Starter', mode: 'UPLOAD', fileKey: 'file' },
          ],
        }),
      )
      .attach('file', Buffer.from('not staged'), 'file.txt')
      .expect(400);
    expect(staged).toHaveLength(before);
  },
);
