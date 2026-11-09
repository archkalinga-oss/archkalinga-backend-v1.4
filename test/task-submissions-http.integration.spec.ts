import 'reflect-metadata';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { isolatedDatabase } from './support/isolated-database.js';
import { signToken } from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';
import { Database } from '../src/database/database.js';
import { Storage } from '../src/common/storage/storage.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

let projectId: string;

let membershipId: string;

let token: string;

const objects = new Map<string, Buffer>();

beforeAll(async () => {
  isolated = await isolatedDatabase();
  process.env.DATABASE_URL = isolated.container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  process.env.SECRET_KEY =
    'isolated-http-task-submission-secret-over-thirty-two';
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const userId = randomUUID();
  const sessionId = randomUUID();
  await isolated.source.manager.insert(User, {
    id: userId,
    email: 'task-submission-http@example.test',
    displayName: 'HTTP owner',
    passwordHash: 'unused',
  });
  await isolated.source.manager.insert(UserSession, {
    id: sessionId,
    user: await isolated.source.manager.findOneByOrFail(User, { id: userId }),
    refreshTokenHash: 'unused',
    expiresAt: new Date(Date.now() + 60000),
  });
  const workspace = await new WorkspacesService(db).create(userId, {
    name: 'HTTP task-submissions',
  });
  const project = await new ProjectsService(db).create(userId, workspace.id, {
    name: 'HTTP task-submission project',
    timezone: 'UTC',
  });
  projectId = project.id;
  membershipId = (
    await isolated.source.manager.findOneByOrFail(ProjectMembership, {
      project: { id: projectId },
      user: { id: userId },
    })
  ).id;
  token = await signToken(
    { sub: userId, sid: sessionId, kind: 'access', generation: 0 },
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
    throw new Error('Compile storage');
  const storageType = storageModule.Storage as typeof Storage;
  vi.spyOn(storageType.prototype, 'put').mockImplementation(
    async (key, bytes) => {
      objects.set(key, bytes);
    },
  );
  vi.spyOn(storageType.prototype, 'remove').mockImplementation(async (key) => {
    objects.delete(key);
  });
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Compile application');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await isolated?.close();
  vi.restoreAllMocks();
});

function payload() {
  return {
    idempotencyKey: randomUUID(),
    task: {
      title: 'HTTP TaskSubmission',
      assigneeMembershipIds: [membershipId],
    },
    checklists: [
      {
        localId: 'work',
        title: 'Executable work',
        deliverables: [{ name: 'Evidence' }],
      },
    ],
  };
}

it('accepts JSON, rejects nested writable derived state and validates actual multipart files', async () => {
  const json = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  expect(json.body).toHaveProperty('replayed', false);
  expect(json.body).toHaveProperty('receipt.runId');
  const invalid = payload();
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({ ...invalid, task: { ...invalid.task, status: 'DONE' } })
    .expect(400);
  const multipart = {
    ...payload(),
    starterDocuments: [{ mode: 'UPLOAD', name: 'Starter', fileKey: 'file' }],
  };
  const response = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .field('payload', JSON.stringify(multipart))
    .attach('file', Buffer.from('private multipart bytes'), {
      filename: 'starter.txt',
      contentType: 'text/plain',
    })
    .expect(201);
  expect(response.body).toHaveProperty('replayed', false);
  expect(objects.size).toBe(1);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .field('payload', JSON.stringify(multipart))
    .attach('unreferenced', Buffer.from('unused'), {
      filename: 'unused.txt',
      contentType: 'text/plain',
    })
    .expect(400);
  expect(objects.size).toBe(1);
});

it('rejects the removed simple creation route', async () => {
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks`)
    .auth(token, { type: 'bearer' })
    .send({ title: 'Removed path', idempotencyKey: randomUUID() })
    .expect(404);
});

it('creates and edits parent tasks through one wizard vocabulary, preserving omissions and clearing explicit lists', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: {
        ...payload().task,
        description: 'Keep this description',
        reporteeMembershipId: membershipId,
        rank: 4,
        labelIds: [],
      },
    })
    .expect((response) => {
      if (response.status !== 201)
        throw new Error(JSON.stringify(response.body));
    })
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const patch = {
    idempotencyKey: randomUUID(),
    expectedRevision: created.body.current.revision,
    task: { title: 'Edited parent' },
  };
  const edited = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send(patch)
    .expect(200);
  expect(edited.body.current).toMatchObject({
    title: 'Edited parent',
    description: 'Keep this description',
    rank: 4,
  });
  expect(edited.body.current.checklist).toHaveLength(1);
  expect(edited.body.current.assigneeMembershipIds).toHaveLength(1);
  const replay = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send(patch)
    .expect(200);
  expect(replay.body.replayed).toBe(true);
  expect(replay.body.receipt).toEqual(edited.body.receipt);
  const cleared = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: edited.body.current.revision,
      task: { assigneeMembershipIds: [], labelIds: [] },
      checklists: [],
      starterDocuments: [],
      dependencies: [],
      taskDependencies: [],
    })
    .expect(200);
  expect(cleared.body.current.checklist).toEqual([]);
  expect(cleared.body.current.assigneeMembershipIds).toEqual([]);
  expect(JSON.stringify(cleared.body)).not.toMatch(
    /pkid|passwordHash|storageKey/,
  );
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      task: { title: 'Stale' },
    })
    .expect(409);
});

it('creates independent checklist branches and edits them without changing the source link or exceeding parent dates', async () => {
  const parent = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: { ...payload().task, description: 'Parent description' },
      checklists: [
        {
          localId: 'source',
          title: 'Source',
          description: 'Never inherit',
          durationDays: 8,
          earliestStartDate: '2026-11-16',
        },
        {
          localId: 'start',
          title: 'Start anchor',
          earliestStartDate: '2026-11-09',
        },
        {
          localId: 'end',
          title: 'End anchor',
          earliestStartDate: '2026-12-30',
        },
      ],
    })
    .expect((response) => {
      if (response.status !== 201)
        throw new Error(JSON.stringify(response.body));
    })
    .expect(201);
  const source = parent.body.current.checklist[0];
  const branch = {
    ...payload(),
    task: {
      title: 'Independent branch',
      assigneeMembershipIds: [membershipId],
    },
    checklists: [{ localId: 'branch-work', title: 'Branch work' }],
    branchFrom: {
      checklistItemId: source.id,
      expectedRevision: source.revision,
    },
  };
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(branch)
    .expect((response) => {
      if (response.status !== 201)
        throw new Error(JSON.stringify(response.body));
    })
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  expect(created.body.current).toMatchObject({
    description: '',
    durationDays: null,
    earliestStartDate: null,
    manualStartDate: null,
    manualFinishDate: null,
    parentTaskId: parent.body.receipt.taskId,
  });
  const edited = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: created.body.current.revision,
      task: {
        title: 'Edited branch',
        manualStartDate: '2026-11-17',
        manualFinishDate: '2026-11-18',
      },
    })
    .expect(200);
  expect(edited.body.current.title).toBe('Edited branch');
  const invalid = {
    idempotencyKey: randomUUID(),
    expectedRevision: edited.body.current.revision,
    task: {
      title: 'Must roll back',
      manualStartDate: '2027-01-15',
      manualFinishDate: '2027-01-18',
    },
  };
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send(invalid)
    .expect(400);
  const unchanged = await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(unchanged.body).toMatchObject({
    title: 'Edited branch',
    revision: edited.body.current.revision,
    manualFinishDate: '2026-11-18',
  });
  const linked = await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${parent.body.receipt.taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(linked.body.checklist[0].linkedChildTaskId).toBe(taskId);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: edited.body.current.revision,
      task: { parentTaskId: null },
    })
    .expect(409);
  const secondSource = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: { ...payload().task },
      checklists: [
        { localId: 'source', title: 'Second source' },
        {
          localId: 'end',
          title: 'End anchor',
          earliestStartDate: '2026-12-30',
        },
      ],
    })
    .expect((response) => {
      if (response.status !== 201)
        throw new Error(JSON.stringify(response.body));
    })
    .expect(201);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...branch,
      idempotencyKey: randomUUID(),
      task: { ...branch.task, manualStartDate: '2027-01-05' },
      branchFrom: {
        checklistItemId: secondSource.body.current.checklist[0].id,
        expectedRevision: 1,
      },
    })
    .expect(400);
});

it('edits existing checklist/document UUIDs, classifications, dependencies and multipart starters atomically', async () => {
  const { queryRows } = await import('../src/database/query.js');
  const selections: string[] = [];
  for (const table of [
    'project_task_types',
    'project_priorities',
    'project_severities',
    'project_labels',
  ]) {
    const [row] = await queryRows<{ id: string }>(
      isolated.source.manager,
      `insert into ${table}(project_pkid,name) values((select pkid from projects where id=$1),$2) returning id`,
      [projectId, `Wizard ${table}`],
    );
    if (!row) throw new Error('Missing classification');
    selections.push(row.id);
  }
  const [taskTypeId, priorityId, severityId, labelId] = selections;
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: {
        ...payload().task,
        taskTypeId,
        priorityId,
        severityId,
        labelIds: [labelId],
      },
      checklists: [
        {
          localId: 'first',
          title: 'First',
          description: 'Keep checklist description',
          deliverables: [
            { name: 'Evidence', description: 'Keep document description' },
          ],
        },
        { localId: 'second', title: 'Second' },
      ],
      dependencies: [{ predecessor: 'first', successor: 'second', type: 'FS' }],
    })
    .expect(201);
  expect(created.body.current).toMatchObject({
    taskTypeId,
    priorityId,
    severityId,
    labelIds: [labelId],
  });
  const taskId: string = created.body.receipt.taskId;
  const first = created.body.current.checklist[0];
  const second = created.body.current.checklist[1];
  const [document] = await queryRows<{ id: string; revision: number }>(
    isolated.source.manager,
    'select id,revision from task_documents_uuid_rows where task_id=$1',
    [taskId],
  );
  if (!document) throw new Error('Missing deliverable');
  const nestedPatch = {
    idempotencyKey: randomUUID(),
    expectedRevision: created.body.current.revision,
    task: { priorityId: null, labelIds: [] },
    checklists: [
      {
        id: first.id,
        expectedRevision: first.revision,
        title: 'Updated first',
        deliverables: [
          {
            id: document.id,
            expectedRevision: document.revision,
            name: 'Updated evidence',
          },
        ],
      },
      { id: second.id, expectedRevision: second.revision },
    ],
    dependencies: [],
  };
  const edited = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send(nestedPatch)
    .expect(200);
  expect(edited.body.current.priorityId).toBeNull();
  expect(edited.body.current.labelIds).toEqual([]);
  expect(edited.body.current.checklist[0]).toMatchObject({
    id: first.id,
    title: 'Updated first',
    description: 'Keep checklist description',
  });
  expect(
    await queryRows(
      isolated.source.manager,
      'select id from checklist_dependencies_uuid_rows where predecessor_id=$1',
      [first.id],
    ),
  ).toEqual([]);
  const revisions = await queryRows<{ name: string; description: string }>(
    isolated.source.manager,
    'select name,description from task_document_revisions_uuid_rows where document_id=$1 order by revision_number',
    [document.id],
  );
  expect(revisions).toEqual([
    { name: 'Evidence', description: 'Keep document description' },
    { name: 'Updated evidence', description: 'Keep document description' },
  ]);
  const multipart = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .field(
      'payload',
      JSON.stringify({
        idempotencyKey: randomUUID(),
        expectedRevision: edited.body.current.revision,
        starterDocuments: [
          { name: 'New starter', mode: 'UPLOAD', fileKey: 'file' },
        ],
      }),
    )
    .attach('file', Buffer.from('new private starter'), {
      filename: 'starter.txt',
      contentType: 'text/plain',
    })
    .expect(200);
  expect(multipart.body.current.revision).toBe(
    edited.body.current.revision + 1,
  );
  expect(JSON.stringify(multipart.body)).not.toMatch(
    /pkid|passwordHash|storageKey/,
  );
});

it('serializes concurrent edits and rechecks membership on replay', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const patches = ['First edit', 'Second edit'].map((title) => ({
    idempotencyKey: randomUUID(),
    expectedRevision: created.body.current.revision,
    task: { title },
  }));
  const outcomes = await Promise.all(
    patches.map((patch) =>
      request(app.getHttpServer())
        .patch(`/projects/${projectId}/task-submissions/${taskId}`)
        .auth(token, { type: 'bearer' })
        .send(patch),
    ),
  );
  expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([200, 409]);
  const winner = outcomes.findIndex((outcome) => outcome.status === 200);
  await isolated.source.manager.update(
    ProjectMembership,
    { id: membershipId },
    { active: false },
  );
  try {
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}/task-submissions/${taskId}`)
      .auth(token, { type: 'bearer' })
      .send(patches[winner])
      .expect(404);
  } finally {
    await isolated.source.manager.update(
      ProjectMembership,
      { id: membershipId },
      { active: true },
    );
  }
});

it('rolls back all edit effects and compensates uploaded bytes on late delivery failure', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const count = objects.size;
  const patch = {
    idempotencyKey: randomUUID(),
    expectedRevision: created.body.current.revision,
    task: { title: 'Rolled back' },
    starterDocuments: [
      { name: 'Failed starter', mode: 'UPLOAD', fileKey: 'file' },
    ],
  };
  await isolated.source.query(
    "create function reject_wizard_edit() returns trigger language plpgsql as $$ begin if NEW.event_type='TASK_SUBMISSION_EDITED' then raise exception 'wizard edit delivery failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_wizard_edit before insert on event_deliveries for each row execute function reject_wizard_edit()',
  );
  try {
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}/task-submissions/${taskId}`)
      .auth(token, { type: 'bearer' })
      .field('payload', JSON.stringify(patch))
      .attach('file', Buffer.from('compensated'), {
        filename: 'failed.txt',
        contentType: 'text/plain',
      })
      .expect(500);
    expect(objects.size).toBe(count);
    const unchanged = await request(app.getHttpServer())
      .get(`/projects/${projectId}/tasks/${taskId}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(unchanged.body).toMatchObject({
      title: created.body.current.title,
      revision: created.body.current.revision,
    });
    const { queryRows } = await import('../src/database/query.js');
    expect(
      await queryRows(
        isolated.source.manager,
        'select id from saved_request_results where idempotency_key=$1',
        [patch.idempotencyKey],
      ),
    ).toEqual([]);
    expect(
      await queryRows(
        isolated.source.manager,
        "select id from task_documents_uuid_rows where task_id=$1 and kind='STARTER'",
        [taskId],
      ),
    ).toEqual([]);
  } finally {
    await isolated.source.query(
      'drop trigger reject_wizard_edit on event_deliveries',
    );
    await isolated.source.query('drop function reject_wizard_edit()');
  }
});

it('selects a different reportee on create and edit while retaining atomic related-document writes', async () => {
  const { queryRows } = await import('../src/database/query.js');
  const other = randomUUID();
  await isolated.source.manager.insert(User, {
    id: other,
    email: `${other}@example.test`,
    displayName: 'Other reportee',
    passwordHash: 'unused',
  });
  await isolated.source.query(
    'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) select p.workspace_pkid,u.pkid,wm.role_pkid from projects p join users u on u.id=$2 join project_memberships pm on pm.id=$3 join workspace_members wm on wm.workspace_pkid=p.workspace_pkid and wm.user_pkid=pm.user_pkid where p.id=$1',
    [projectId, other, membershipId],
  );
  const [membership] = await queryRows<{ id: string }>(
    isolated.source.manager,
    'insert into project_memberships(project_pkid,user_pkid,role_pkid) select p.pkid,u.pkid,pm.role_pkid from projects p join users u on u.id=$2 join project_memberships pm on pm.id=$3 where p.id=$1 returning id',
    [projectId, other, membershipId],
  );
  if (!membership) throw new Error('Missing test reportee membership');
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: { ...payload().task, reporteeMembershipId: membership.id },
    })
    .expect(201);
  expect(created.body.current.reporteeMembershipId).toBe(membership.id);
  const editable = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const first = editable.body.current.checklist[0];
  const edited = await request(app.getHttpServer())
    .patch(
      `/projects/${projectId}/task-submissions/${editable.body.receipt.taskId}`,
    )
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: editable.body.current.revision,
      task: { reporteeMembershipId: membership.id },
      checklists: [
        {
          id: first.id,
          expectedRevision: first.revision,
          title: 'Edited before transferring reportee',
        },
      ],
    })
    .expect(200);
  expect(edited.body.current.reporteeMembershipId).toBe(membership.id);
});

it('clears nullable schedule values on edit and preserves the duration', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: {
        title: 'Scheduled task',
        durationDays: 2,
        earliestStartDate: '2026-11-09',
        manualStartDate: '2026-11-09',
        manualFinishDate: '2026-11-11',
      },
    })
    .expect(201);
  const edited = await request(app.getHttpServer())
    .patch(
      `/projects/${projectId}/task-submissions/${created.body.receipt.taskId}`,
    )
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: created.body.current.revision,
      task: {
        manualStartDate: null,
        manualFinishDate: null,
        earliestStartDate: null,
      },
    })
    .expect(200);
  expect(edited.body.current).toMatchObject({
    durationDays: '2.0000',
    manualStartDate: null,
    manualFinishDate: null,
    earliestStartDate: null,
  });
});

it('reads and saves one complete task form without rewriting retained document or checklist identities', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      checklists: [
        { localId: 'a', title: 'First', deliverables: [{ name: 'Evidence' }] },
        { localId: 'b', title: 'Second' },
      ],
      dependencies: [{ predecessor: 'a', successor: 'b', type: 'FS' }],
    })
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const form = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(form.body.taskId).toBe(taskId);
  expect(form.body.task).not.toHaveProperty('progress');
  expect(form.body).not.toHaveProperty('children');
  expect(form.body).not.toHaveProperty('changeRequests');
  expect(form.body.checklists[0].deliverables[0]).toMatchObject({
    name: 'Evidence',
    expectedRevision: 1,
  });
  expect(form.body.dependencies).toHaveLength(1);
  expect(JSON.stringify(form.body)).not.toMatch(
    /pkid|passwordHash|storageKey|sourceAttachment/,
  );
  const { taskId: _identity, ...editable } = form.body;
  const saved = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      ...editable,
      idempotencyKey: randomUUID(),
      task: { ...editable.task, title: 'Saved complete form' },
    })
    .expect(200);
  expect(saved.body.current.title).toBe('Saved complete form');
  const reread = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(reread.body.checklists).toEqual(form.body.checklists);
  expect(reread.body.dependencies).toEqual(form.body.dependencies);
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .expect(401);
});

it('round-trips parent branch markers and branch source context while editing only one task', async () => {
  const parent = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const source = parent.body.current.checklist[0];
  const child = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: { title: 'Fresh branch', assigneeMembershipIds: [membershipId] },
      branchFrom: {
        checklistItemId: source.id,
        expectedRevision: source.revision,
      },
    })
    .expect(201);
  const parentId: string = parent.body.receipt.taskId;
  const childId: string = child.body.receipt.taskId;
  for (const taskId of [parentId, childId]) {
    const form = await request(app.getHttpServer())
      .get(`/projects/${projectId}/task-submissions/${taskId}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    const { taskId: _identity, ...editable } = form.body;
    if (taskId === childId)
      expect(editable.branchFrom).toEqual({
        checklistItemId: source.id,
        expectedRevision: source.revision + 1,
      });
    else expect(editable).not.toHaveProperty('branchFrom');
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}/task-submissions/${taskId}`)
      .auth(token, { type: 'bearer' })
      .send({
        ...editable,
        idempotencyKey: randomUUID(),
        task: { ...editable.task, title: `Edited ${taskId}` },
      })
      .expect(200);
    const reread = await request(app.getHttpServer())
      .get(`/projects/${projectId}/task-submissions/${taskId}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(reread.body.checklists).toEqual(form.body.checklists);
  }
  const root = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${parentId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${parentId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: root.body.expectedRevision,
      branchFrom: {
        checklistItemId: source.id,
        expectedRevision: source.revision + 1,
      },
    })
    .expect(409);
  const branch = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${childId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${childId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: branch.body.expectedRevision,
      branchFrom: { checklistItemId: randomUUID(), expectedRevision: 1 },
    })
    .expect(409);
});

it('rejects multi-task and change-request writes without partially saving task metadata', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  for (const extra of [
    { children: [{ title: 'Nested task' }] },
    { changeRequests: [{ title: 'Separate lifecycle' }] },
    {
      checklists: [
        {
          localId: 'nested',
          title: 'Nested',
          branchedTask: { title: 'Not this request' },
        },
      ],
    },
  ]) {
    await request(app.getHttpServer())
      .patch(
        `/projects/${projectId}/task-submissions/${created.body.receipt.taskId}`,
      )
      .auth(token, { type: 'bearer' })
      .send({
        idempotencyKey: randomUUID(),
        expectedRevision: created.body.current.revision,
        task: { title: 'Must not change' },
        ...extra,
      })
      .expect(400);
  }
  const current = await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${created.body.receipt.taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(current.body.title).toBe(created.body.current.title);
  expect(current.body.revision).toBe(created.body.current.revision);
});

it('retains accepted checklist/document history on a complete form save and rejects changes to locked work', async () => {
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const item = created.body.current.checklist[0];
  for (const [action, expectedRevision] of [
    ['SUBMIT', 1],
    ['ACCEPT', 2],
  ]) {
    await request(app.getHttpServer())
      .post(`/projects/${projectId}/checklist/${item.id}/commands`)
      .auth(token, { type: 'bearer' })
      .send({ action, expectedRevision, idempotencyKey: randomUUID() })
      .expect(201);
  }
  const form = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  const { taskId: _identity, ...editable } = form.body;
  const saved = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      ...editable,
      idempotencyKey: randomUUID(),
      task: { ...editable.task, title: 'Task title can change' },
    })
    .expect(200);
  expect(saved.body.current.checklist[0]).toMatchObject({
    id: item.id,
    revision: 3,
    effectiveStage: 'DONE',
  });
  const after = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(after.body.checklists).toEqual(form.body.checklists);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: after.body.expectedRevision,
      checklists: [
        { ...after.body.checklists[0], title: 'Cannot rewrite accepted work' },
      ],
    })
    .expect(409);
  const { queryRows } = await import('../src/database/query.js');
  const history = await queryRows<{ outcome: string }>(
    isolated.source.manager,
    'select outcome from checklist_submissions_uuid_rows where checklist_entry_id=$1',
    [item.id],
  );
  expect(history).toEqual([{ outcome: 'ACCEPTED' }]);
});

it('replaces local checklist dependencies without removing dependencies owned by other tasks', async () => {
  const external = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  const target = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      checklists: [
        { localId: 'first', title: 'First' },
        { localId: 'second', title: 'Second' },
      ],
      dependencies: [{ predecessor: 'first', successor: 'second', type: 'FS' }],
    })
    .expect(201);
  const { Project } =
    await import('../src/projects/entities/project.entity.js');
  const project = await isolated.source.manager.findOneByOrFail(Project, {
    id: projectId,
  });
  const linked = await request(app.getHttpServer())
    .post(`/projects/${projectId}/schedule/dependencies/checklist`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: project.scheduleInputRevision,
      predecessorId: external.body.current.checklist[0].id,
      successorId: target.body.current.checklist[0].id,
      type: 'FS',
      lagDays: 0,
    })
    .expect(201);
  const taskId: string = target.body.receipt.taskId;
  const form = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(form.body.dependencies).toHaveLength(1);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: form.body.expectedRevision,
      dependencies: [],
    })
    .expect(200);
  const { queryRows } = await import('../src/database/query.js');
  expect(
    await queryRows(
      isolated.source.manager,
      'select id from checklist_dependencies_uuid_rows where id=$1',
      [linked.body.dependencyId],
    ),
  ).toEqual([{ id: linked.body.dependencyId }]);
  const after = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(after.body.dependencies).toEqual([]);
});
