import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Database } from '../src/database/database.js';
import { Storage } from '../src/common/storage/storage.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { signToken } from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';
import { isolatedDatabase } from './support/isolated-database.js';
import { startHttpTestApplication } from './support/start-http-test-application.js';
import { defineDocument } from '../src/documents/services/document-definitions.js';
import { saveReviewNote } from '../src/tasks/services/checklists/save-review-note.js';
import { lockIdentity, lockProject } from '../src/database/locks.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

let owner: { userId: string; token: string };

let projectId: string;

const bytes = new Map<string, Buffer>();

async function account() {
  const userId = randomUUID(),
    sid = randomUUID();
  await isolated.source.manager.insert(User, {
    id: userId,
    email: `${userId}@example.test`,
    displayName: 'Workflow person',
    passwordHash: 'never-public',
  });
  await isolated.source.manager.insert(UserSession, {
    id: sid,
    user: await isolated.source.manager.findOneByOrFail(User, { id: userId }),
    refreshTokenHash: `never-public-${sid}`,
    expiresAt: new Date(Date.now() + 3600000),
  });
  return {
    userId,
    token: await signToken(
      { sub: userId, sid, kind: 'access', generation: 0 },
      readEnvironment(),
    ),
  };
}

beforeAll(async () => {
  isolated = await isolatedDatabase();
  process.env.DATABASE_URL = isolated.container.getConnectionUri();
  const database = new Database();
  Object.defineProperty(database, 'dataSource', { value: isolated.source });
  owner = await account();
  const workspace = await new WorkspacesService(database).create(owner.userId, {
    name: 'Workflow fixture',
  });
  const project = await new ProjectsService(database).create(
    owner.userId,
    workspace.id,
    {
      name: 'Workflow project',
      timezone: 'Africa/Kigali',
      plannedStartDate: '2026-11-16',
    },
  );
  projectId = project.id;
  const storagePath = '../dist/common/storage/storage.js';
  const storageModule: { Storage: typeof Storage } = await import(storagePath);
  vi.spyOn(storageModule.Storage.prototype, 'put').mockImplementation(
    async (key, content) => {
      bytes.set(key, content);
    },
  );
  vi.spyOn(storageModule.Storage.prototype, 'remove').mockImplementation(
    async (key) => {
      bytes.delete(key);
    },
  );
  const mainPath = '../dist/main.js';
  const main: { createApplication: () => Promise<INestApplication> } =
    await import(mainPath);
  app = await main.createApplication();
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
  vi.restoreAllMocks();
  await isolated?.close();
});

async function work(assigneeUserId = owner.userId) {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(owner.token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: { title: 'Workflow work', assigneeUserIds: [assigneeUserId] },
      checklists: [{ localId: 'work', title: 'Execute' }],
    })
    .expect(201);
  return {
    taskId: String(created.body.receipt.taskId),
    itemId: String(created.body.current.checklist[0].id),
  };
}

async function accept(taskId: string, token = owner.token) {
  return request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
}

function documents(taskId: string) {
  return `/projects/${projectId}/tasks/${taskId}/documents`;
}

function document(id: string) {
  return `/projects/${projectId}/documents/${id}`;
}

function command(itemId: string) {
  return `/projects/${projectId}/checklist/${itemId}/commands`;
}

it('opens recipient-only offers from precise destinations without granting task access', async () => {
  const recipient = await account(),
    other = await account();
  const { taskId } = await work(recipient.userId);
  const inbox = await request(app.getHttpServer())
    .get('/notifications')
    .auth(recipient.token, { type: 'bearer' })
    .expect(200);
  const destination = inbox.body.items.find(
    (item: { destination: { taskId?: string } }) =>
      item.destination.taskId === taskId,
  ).destination;
  expect(destination).toMatchObject({
    kind: 'ASSIGNMENT_OFFER',
    taskId,
    projectId,
  });
  const path = `/projects/${projectId}/assignment-requests/${destination.id}`;
  const offer = await request(app.getHttpServer())
    .get(path)
    .auth(recipient.token, { type: 'bearer' })
    .expect(200);
  expect(offer.body).toMatchObject({
    title: 'Workflow work',
    projectName: 'Workflow project',
    workspaceName: 'Workflow fixture',
    canDecide: true,
    revision: 1,
  });
  expect(JSON.stringify(offer.body)).not.toMatch(
    /pkid|never-public|password|description/,
  );
  await request(app.getHttpServer())
    .get(path)
    .auth(other.token, { type: 'bearer' })
    .expect(404);
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(recipient.token, { type: 'bearer' })
    .expect(404);
  const decision = {
    decision: 'ACCEPT',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  const first = await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipient.token, { type: 'bearer' })
    .send(decision)
    .expect(201);
  const replay = await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipient.token, { type: 'bearer' })
    .send(decision)
    .expect(201);
  expect(replay.body.receipt).toEqual(first.body.receipt);
  expect(replay.body).toMatchObject({
    replayed: true,
    current: { canDecide: false, status: 'ACCEPTED' },
  });
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(recipient.token, { type: 'bearer' })
    .expect(200);
});

it('deduplicates document creation and concurrent uploads, preserves omitted metadata and separates history pages', async () => {
  const { taskId } = await work();
  const input = {
    kind: 'STARTER',
    name: 'Input',
    description: 'Keep this',
    idempotencyKey: randomUUID(),
  };
  const first = await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send(input)
    .expect(201);
  const retry = await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send(input)
    .expect(201);
  expect(retry.body).toEqual(first.body);
  const id = String(first.body.id);
  await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send({ ...input, name: 'Different' })
    .expect(409);
  await request(app.getHttpServer())
    .patch(document(id))
    .auth(owner.token, { type: 'bearer' })
    .send({ name: 'Renamed', expectedRevision: 1 })
    .expect(200);
  const key = randomUUID();
  const upload = (requestKey: string, content = 'same file') =>
    request(app.getHttpServer())
      .post(`${document(id)}/files`)
      .auth(owner.token, { type: 'bearer' })
      .field('idempotencyKey', requestKey)
      .attach('file', Buffer.from(content), 'input.txt');
  const uploads = await Promise.all([
    upload(key).expect(201),
    upload(key).expect(201),
  ]);
  expect(uploads[0].body).toEqual(uploads[1].body);
  await upload(key).expect(201);
  await upload(key, 'changed bytes').expect(409);
  const next = await upload(randomUUID()).expect(201);
  expect(next.body.version).toBe(2);
  const history = await request(app.getHttpServer())
    .get(document(id))
    .query({
      versionsOffset: 1,
      versionsLimit: 1,
      revisionsOffset: 0,
      revisionsLimit: 1,
    })
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(history.body.versions[0]).toMatchObject({ version: 1 });
  expect(history.body.revisions[0]).toMatchObject({
    name: 'Renamed',
    description: 'Keep this',
  });
  expect(history.body.versionsPage.nextOffset).toBeNull();
  expect(history.body.revisionsPage.nextOffset).toBe(1);
  const listed = await request(app.getHttpServer())
    .get(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(listed.body[0]).toMatchObject({
    latestFile: { id: next.body.id, version: 2 },
    capabilities: { upload: { allowed: true } },
  });
  expect(bytes.size).toBe(2);
  expect(JSON.stringify(listed.body)).not.toMatch(
    /pkid|storageKey|never-public/,
  );
  await isolated.source.query(
    'update project_memberships set active=false where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
    [projectId, owner.userId],
  );
  try {
    await upload(key).expect(404);
  } finally {
    await isolated.source.query(
      'update project_memberships set active=true where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
      [projectId, owner.userId],
    );
  }
});

it('rolls back failed uploads and cleans staged objects without saving an outcome', async () => {
  const { taskId } = await work();
  const defined = await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send({ kind: 'STARTER', name: 'Failure', idempotencyKey: randomUUID() })
    .expect(201);
  const id = String(defined.body.id),
    key = randomUUID(),
    before = bytes.size;
  await isolated.source.query(
    "create function reject_workflow_file() returns trigger language plpgsql as $$ begin if NEW.event_type='DOCUMENT_FILE_ADDED' then raise exception 'fixture failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_workflow_file before insert on event_deliveries for each row execute function reject_workflow_file()',
  );
  try {
    await request(app.getHttpServer())
      .post(`${document(id)}/files`)
      .auth(owner.token, { type: 'bearer' })
      .field('idempotencyKey', key)
      .attach('file', Buffer.from('failed'), 'failed.txt')
      .expect(500);
  } finally {
    await isolated.source.query(
      'drop trigger reject_workflow_file on event_deliveries',
    );
    await isolated.source.query('drop function reject_workflow_file()');
  }
  expect(bytes.size).toBe(before);
  const saved = await isolated.source.query(
    'select id from saved_request_results where idempotency_key=$1',
    [key],
  );
  expect(saved).toHaveLength(0);
  const retry = await request(app.getHttpServer())
    .post(`${document(id)}/files`)
    .auth(owner.token, { type: 'bearer' })
    .field('idempotencyKey', key)
    .attach('file', Buffer.from('failed'), 'failed.txt')
    .expect(201);
  expect(retry.body.version).toBe(1);
});

it('keeps checklist replay progress, exact review destinations and continuation beyond 100 historical rows', async () => {
  const recipient = await account();
  const { taskId, itemId } = await work(recipient.userId);
  await accept(taskId, recipient.token);
  await isolated.source.transaction(async (manager) => {
    await lockIdentity(manager, owner.userId);
    await lockProject(manager, projectId);
    for (let index = 0; index < 101; index++)
      await defineDocument(manager, projectId, taskId, owner.userId, {
        kind: 'DELIVERABLE',
        checklistItemId: itemId,
        name: `Output ${index}`,
        description: '',
      });
  });
  const submit = {
    action: 'SUBMIT',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  const first = await request(app.getHttpServer())
    .post(command(itemId))
    .auth(recipient.token, { type: 'bearer' })
    .send(submit)
    .expect(201);
  const retry = await request(app.getHttpServer())
    .post(command(itemId))
    .auth(recipient.token, { type: 'bearer' })
    .send(submit)
    .expect(201);
  expect(Object.keys(retry.body).sort()).toEqual(
    Object.keys(first.body).sort(),
  );
  expect(retry.body).toMatchObject({
    receipt: first.body.receipt,
    taskProgress: first.body.taskProgress,
    replayed: true,
  });
  await isolated.source.transaction(async (manager) => {
    await lockIdentity(manager, owner.userId);
    await lockProject(manager, projectId);
    let noteId: string | undefined;
    for (let index = 0; index < 101; index++) {
      const note = await saveReviewNote(
        manager,
        projectId,
        itemId,
        owner.userId,
        {
          body: `Review ${index}`,
          expectedRevision: 2 + index,
          idempotencyKey: randomUUID(),
          ...(noteId ? { noteId } : {}),
        },
      );
      if (
        !note ||
        typeof note !== 'object' ||
        !('noteId' in note) ||
        typeof note.noteId !== 'string' ||
        !('submissionId' in note)
      )
        throw new Error('Missing review note identity');
      noteId = note.noteId;
      expect(note.submissionId).toBe(first.body.receipt.submissionId);
    }
  });
  const { deliverInbox } =
    await import('../src/notifications/deliver-inbox.js');
  const [event] = await isolated.source.query(
    "select id from audit_events_uuid_rows where resource_id=$1 and event_type='CHECKLIST_SUBMIT'",
    [itemId],
  );
  await isolated.source.transaction((manager) =>
    deliverInbox(manager, String(event.id)),
  );
  const inbox = await request(app.getHttpServer())
    .get('/notifications')
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(inbox.body.items).toContainEqual(
    expect.objectContaining({
      destination: {
        kind: 'CHECKLIST',
        projectId,
        taskId,
        id: itemId,
        submissionId: first.body.receipt.submissionId,
      },
    }),
  );
  const history = await request(app.getHttpServer())
    .get(`/projects/${projectId}/checklist/${itemId}/history`)
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(history.body[0].evidence).toHaveLength(100);
  expect(history.body[0].evidencePage.nextOffset).toBe(100);
  expect(history.body[0].notes).toHaveLength(100);
  expect(history.body[0].notesPage.nextOffset).toBe(100);
  for (const kind of ['notes', 'evidence']) {
    const continuation = await request(app.getHttpServer())
      .get(
        `/projects/${projectId}/checklist/${itemId}/history/${first.body.receipt.submissionId}/${kind}`,
      )
      .query({ offset: 100, limit: 100 })
      .auth(owner.token, { type: 'bearer' })
      .expect(200);
    expect(continuation.body).toHaveLength(1);
  }
  const accepted = await request(app.getHttpServer())
    .post(command(itemId))
    .auth(owner.token, { type: 'bearer' })
    .send({
      action: 'ACCEPT',
      expectedRevision: 103,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  await request(app.getHttpServer())
    .post(command(itemId))
    .auth(owner.token, { type: 'bearer' })
    .send({
      action: 'REOPEN',
      expectedRevision: accepted.body.current.revision,
      idempotencyKey: randomUUID(),
      note: 'Further work required',
    })
    .expect(201);
  const retained = await request(app.getHttpServer())
    .get(`/projects/${projectId}/checklist/${itemId}/history`)
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(retained.body[0].outcome).toBe('ACCEPTED');
  expect(retained.body[0].evidence).toEqual(history.body[0].evidence);
});

it('returns schedule edit context, safe calendar basis, conflict details and historical receipts', async () => {
  const { taskId } = await work();
  const target = `/projects/${projectId}/schedule/items/task/${taskId}`;
  const input = {
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
    durationDays: 2,
    earliestStartDate: null,
    manualStartDate: null,
    manualFinishDate: null,
    reason: 'Two working days',
  };
  const first = await request(app.getHttpServer())
    .put(target)
    .auth(owner.token, { type: 'bearer' })
    .send(input)
    .expect(200);
  expect(first.body.current.target).toMatchObject({
    id: taskId,
    revision: 2,
    durationDays: 2,
  });
  const second = await request(app.getHttpServer())
    .put(target)
    .auth(owner.token, { type: 'bearer' })
    .send({
      ...input,
      expectedRevision: 2,
      durationDays: 3,
      idempotencyKey: randomUUID(),
    })
    .expect(200);
  const retry = await request(app.getHttpServer())
    .put(target)
    .auth(owner.token, { type: 'bearer' })
    .send(input)
    .expect(200);
  expect(retry.body.receipt).toEqual(first.body.receipt);
  expect(retry.body.current.runId).toBe(second.body.runId);
  expect(retry.body.current.target).toMatchObject({
    revision: 3,
    durationDays: 3,
  });
  const historical = await request(app.getHttpServer())
    .get(target)
    .query({ runId: first.body.runId })
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(historical.body).toMatchObject({
    status: 'READY',
    runId: first.body.runId,
    calendar: {
      timezone: 'Africa/Kigali',
      dateBasis: 'WORKING_DAYS',
      datesAreInstants: false,
    },
  });
  const conflict = await request(app.getHttpServer())
    .put(target)
    .auth(owner.token, { type: 'bearer' })
    .send({
      ...input,
      expectedRevision: 3,
      manualStartDate: '2026-01-01',
      idempotencyKey: randomUUID(),
    })
    .expect(409);
  expect(conflict.body.error).toMatchObject({
    code: 'MANUAL_START_CONFLICT',
    details: { id: taskId },
  });
  const current = await request(app.getHttpServer())
    .get(target)
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(current.body.runId).toBe(second.body.runId);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(owner.token, { type: 'bearer' })
    .send({
      expectedRevision: 3,
      idempotencyKey: randomUUID(),
      task: { title: 'Current renamed title' },
    })
    .expect(200);
  const gantt = await request(app.getHttpServer())
    .get(`/projects/${projectId}/schedule/gantt`)
    .query({ runId: first.body.runId })
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(gantt.body.titleSource).toBe('CURRENT');
  expect(gantt.body.items).toContainEqual(
    expect.objectContaining({
      id: taskId,
      currentTitle: 'Current renamed title',
    }),
  );
  const calendar = await request(app.getHttpServer())
    .get(`/projects/${projectId}/schedule/calendar`)
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  const recalculated = await request(app.getHttpServer())
    .post(`/projects/${projectId}/schedule/runs`)
    .auth(owner.token, { type: 'bearer' })
    .send({
      expectedRevision: calendar.body.inputRevision,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  expect(recalculated.body.current.inputRevision).toBe(
    calendar.body.inputRevision + 1,
  );
});

it('pins an exact output version once on retry while newer source files remain separate', async () => {
  const { taskId, itemId } = await work();
  await accept(taskId);
  const source = await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send({
      kind: 'DELIVERABLE',
      checklistItemId: itemId,
      name: 'Output',
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const upload = () =>
    request(app.getHttpServer())
      .post(`${document(source.body.id)}/files`)
      .auth(owner.token, { type: 'bearer' })
      .field('idempotencyKey', randomUUID())
      .attach('file', Buffer.from('output'), 'output.txt')
      .expect(201);
  const first = await upload();
  const target = await request(app.getHttpServer())
    .post(documents(taskId))
    .auth(owner.token, { type: 'bearer' })
    .send({
      kind: 'STARTER',
      name: 'Pinned output',
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const input = {
    sourceAttachmentId: first.body.id,
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  const pin = () =>
    request(app.getHttpServer())
      .post(`${document(target.body.id)}/references`)
      .auth(owner.token, { type: 'bearer' })
      .send(input)
      .expect(201);
  const pinned = await pin();
  await upload();
  expect((await pin()).body).toEqual(pinned.body);
  const history = await request(app.getHttpServer())
    .get(document(target.body.id))
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(history.body.versions).toHaveLength(1);
  expect(history.body.currentVersion.id).toBe(pinned.body.id);
});

it('explains schedule absence and calendar basis to ordinary readers without calendar administration', async () => {
  const recipient = await account();
  const oldRun = (
    await request(app.getHttpServer())
      .get(`/projects/${projectId}/schedule/gantt`)
      .auth(owner.token, { type: 'bearer' })
      .expect(200)
  ).body.runId;
  const { taskId } = await work(recipient.userId);
  await accept(taskId, recipient.token);
  const target = `/projects/${projectId}/schedule/items/task/${taskId}`;
  const current = await request(app.getHttpServer())
    .get(target)
    .auth(recipient.token, { type: 'bearer' })
    .expect(200);
  expect(current.body).toMatchObject({
    status: 'READY',
    calendar: { timezone: 'Africa/Kigali', dateBasis: 'WORKING_DAYS' },
    explanation: { drivingDependenciesRestricted: true },
  });
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/schedule/calendar`)
    .auth(recipient.token, { type: 'bearer' })
    .expect(403);
  const absent = await request(app.getHttpServer())
    .get(target)
    .query({ runId: oldRun })
    .auth(recipient.token, { type: 'bearer' })
    .expect(200);
  expect(absent.body).toMatchObject({ status: 'NOT_IN_RUN', runId: oldRun });
  const hidden = await work();
  const { loadScheduleInput } =
    await import('../src/tasks/queries/scheduling/load-schedule-input.js');
  const { authorizedScheduleError } =
    await import('../src/tasks/services/scheduling/schedule-calculation-error.js');
  const { DomainError } = await import('../src/common/errors/domain-error.js');
  await expect(
    isolated.source.transaction(async (manager) => {
      const { input } = await loadScheduleInput(manager, projectId);
      return authorizedScheduleError(
        manager,
        projectId,
        recipient.userId,
        input,
        new DomainError('MANUAL_START_CONFLICT', 409, { id: hidden.taskId }),
      );
    }),
  ).rejects.toMatchObject({
    code: 'MANUAL_START_CONFLICT',
    details: undefined,
  });

  const freshWorkspace = await new WorkspacesService(
    Object.assign(new Database(), { dataSource: isolated.source }),
  ).create(owner.userId, { name: 'Uncalculated' });
  const freshProject = await new ProjectsService(
    Object.assign(new Database(), { dataSource: isolated.source }),
  ).create(owner.userId, freshWorkspace.id, {
    name: 'No run',
    timezone: 'UTC',
    plannedStartDate: '2026-11-16',
  });
  const gantt = await request(app.getHttpServer())
    .get(`/projects/${freshProject.id}/schedule/gantt`)
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(gantt.body).toMatchObject({
    status: 'NOT_CALCULATED',
    runId: null,
    calendar: null,
  });
});

it('lists populated override history through the HTTP privacy mapper and restores without changing the recorded event', async () => {
  const { taskId } = await work();
  await request(app.getHttpServer())
    .put(`/projects/${projectId}/schedule/items/task/${taskId}`)
    .auth(owner.token, { type: 'bearer' })
    .send({
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
      durationDays: 4,
      earliestStartDate: null,
      manualStartDate: null,
      manualFinishDate: null,
      reason: 'Allow time for coordination',
    })
    .expect(200);
  const historyPath = `/projects/${projectId}/schedule/overrides`;
  const history = await request(app.getHttpServer())
    .get(historyPath)
    .query({ taskId })
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(history.body).toHaveLength(1);
  const event = history.body[0];
  expect(event.actorSnapshot).toEqual({});
  expect(event.actorUserId).toBe(owner.userId);
  expect(JSON.stringify(event)).not.toMatch(
    /pkid|passwordHash|never-public|@example.test/,
  );
  const restored = await request(app.getHttpServer())
    .post(`${historyPath}/${String(event.id)}/restore`)
    .auth(owner.token, { type: 'bearer' })
    .send({
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
      reason: 'Restore the original estimate',
    })
    .expect(201);
  expect(restored.body.current.target.durationDays).toBe(1);
  const after = await request(app.getHttpServer())
    .get(historyPath)
    .query({ taskId })
    .auth(owner.token, { type: 'bearer' })
    .expect(200);
  expect(after.body).toContainEqual(event);
  expect(after.body).toHaveLength(2);
});
