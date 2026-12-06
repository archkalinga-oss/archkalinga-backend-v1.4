import { startHttpTestApplication } from './support/start-http-test-application.js';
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

let actorUserId: string;

let workspaceId: string;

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
  actorUserId = userId;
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
  workspaceId = workspace.id;
  const project = await new ProjectsService(db).create(userId, workspace.id, {
    name: 'HTTP task-submission project',
    timezone: 'UTC',
    plannedStartDate: '2026-11-09',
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
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
  await isolated?.close();
  vi.restoreAllMocks();
});

async function acceptOwnTask(taskId: string) {
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
}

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
      task: {
        ...payload().task,
        description: 'Parent description',
        manualFinishDate: '2026-12-31',
      },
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
  await acceptOwnTask(parent.body.receipt.taskId);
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
    .expect(409);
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
    .expect(400);
  const secondSource = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      ...payload(),
      task: { ...payload().task, manualFinishDate: '2026-12-31' },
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
  await acceptOwnTask(secondSource.body.receipt.taskId);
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
    .expect(409);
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

it('commits a non-assignee reportee handoff without exposing the task to the outgoing manager', async () => {
  const { queryRows } = await import('../src/database/query.js');
  async function member() {
    const id = randomUUID(),
      sessionId = randomUUID();
    await isolated.source.query(
      "insert into users(id,email,display_name,password_hash) values($1,$2,'Handoff member','private-unused')",
      [id, `${id}@example.test`],
    );
    await isolated.source.query(
      "insert into workspace_members(workspace_pkid,user_pkid,role_pkid) select w.pkid,u.pkid,r.pkid from workspaces w,users u,workspace_roles r where w.id=$1 and u.id=$2 and r.workspace_pkid=w.pkid and r.name='Member'",
      [workspaceId, id],
    );
    const [membership] = await queryRows<{ id: string }>(
      isolated.source.manager,
      "insert into project_memberships(project_pkid,user_pkid,role_pkid) select p.pkid,u.pkid,r.pkid from projects p,users u,project_roles r where p.id=$1 and u.id=$2 and r.project_pkid=p.pkid and r.name='Member' returning id",
      [projectId, id],
    );
    if (!membership) throw new Error('Missing handoff member');
    await isolated.source.query(
      "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) select $1,pkid,$3,now()+interval '1 hour' from users where id=$2",
      [sessionId, id, `private-unused-${sessionId}`],
    );
    return {
      id,
      membershipId: membership.id,
      token: await signToken(
        { sub: id, sid: sessionId, kind: 'access', generation: 0 },
        readEnvironment(),
      ),
    };
  }
  const outgoing = await member(),
    incoming = await member();
  const delegated = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(outgoing.token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: {
        title: 'Created for another reportee',
        reporteeMembershipId: incoming.membershipId,
      },
    })
    .expect(201);
  expect(delegated.body.current).toBeNull();
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${delegated.body.receipt.taskId}`)
    .auth(outgoing.token, { type: 'bearer' })
    .expect(404);
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${delegated.body.receipt.taskId}`)
    .auth(incoming.token, { type: 'bearer' })
    .expect(200);
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: {
        title: 'Private handoff',
        reporteeMembershipId: outgoing.membershipId,
      },
      checklists: [{ localId: 'handoff-work', title: 'Preserved work' }],
    })
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  const patch = {
    idempotencyKey: randomUUID(),
    expectedRevision: created.body.current.revision,
    task: { reporteeMembershipId: incoming.membershipId },
  };
  const invalid = {
    ...patch,
    idempotencyKey: randomUUID(),
    task: { reporteeMembershipId: randomUUID() },
  };
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(outgoing.token, { type: 'bearer' })
    .send(invalid)
    .expect(404);
  const handed = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(outgoing.token, { type: 'bearer' })
    .send(patch)
    .expect(200);
  expect(handed.body).toEqual({
    receipt: { taskId, runId: expect.any(String) },
    current: null,
    replayed: false,
  });
  expect(JSON.stringify(handed.body)).not.toMatch(
    /Private handoff|Preserved work|pkid|private-unused/,
  );
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(outgoing.token, { type: 'bearer' })
    .expect(404);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(outgoing.token, { type: 'bearer' })
    .send(patch)
    .expect(404);
  const current = await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(incoming.token, { type: 'bearer' })
    .expect(200);
  expect(current.body).toMatchObject({
    reporteeUserId: incoming.id,
    title: 'Private handoff',
    revision: patch.expectedRevision + 1,
  });
  expect(
    current.body.checklist.map((entry: { id: string }) => entry.id),
  ).toEqual(
    created.body.current.checklist.map((entry: { id: string }) => entry.id),
  );
  const events = await queryRows<{ count: string }>(
    isolated.source.manager,
    "select count(*) from audit_events_uuid_rows where task_id=$1 and event_type='TASK_SUBMISSION_EDITED'",
    [taskId],
  );
  expect(events).toEqual([{ count: '1' }]);
  expect(
    await queryRows<{ count: string }>(
      isolated.source.manager,
      "select count(*) from saved_request_results where idempotency_key=$1 and operation_name='EDIT_TASK_SUBMISSION'",
      [patch.idempotencyKey],
    ),
  ).toEqual([{ count: '1' }]);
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
  const {
    taskId: _identity,
    task: { parentTaskId: _parent, ...task },
    ...editable
  } = form.body;
  const saved = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      ...editable,
      idempotencyKey: randomUUID(),
      task: { ...task, title: 'Saved complete form' },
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
  await acceptOwnTask(parent.body.receipt.taskId);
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
    const {
      taskId: _identity,
      task: { parentTaskId: _parent, ...task },
      ...editable
    } = form.body;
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
        task: { ...task, title: `Edited ${taskId}` },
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
  await acceptOwnTask(taskId);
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
  const {
    taskId: _identity,
    task: { parentTaskId: _parent, ...task },
    ...editable
  } = form.body;
  const saved = await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      ...editable,
      idempotencyKey: randomUUID(),
      task: { ...task, title: 'Task title can change' },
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
    });
  expect(linked.status, JSON.stringify(linked.body)).toBe(201);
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

it('accepts app-wide assignments and atomically joins workspace and project without invitations', async () => {
  const { Workspace } =
    await import('../src/workspaces/entities/workspace.entity.js');
  const { queryRows } = await import('../src/database/query.js');
  const userId = randomUUID();
  const email = `${userId}@example.test`;
  await isolated.source.manager.insert(User, {
    id: userId,
    email,
    displayName: `Appwide ${userId}`,
    passwordHash: 'unused',
    discoveryEnabled: true,
    emailVerifiedAt: new Date(),
  });
  await isolated.source.manager.update(
    Workspace,
    { id: workspaceId },
    { discoveryEnabled: true },
  );
  const search = await request(app.getHttpServer())
    .get(`/identity/discovery/${workspaceId}`)
    .query({ q: userId, limit: 10 })
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(search.body.map((row: { id: string }) => row.id)).toContain(userId);
  expect(JSON.stringify(search.body)).not.toMatch(/passwordHash|email|pkid/);
  const candidate = {
    idempotencyKey: randomUUID(),
    task: { title: 'Acknowledged task', assigneeUserIds: [userId] },
    checklists: [
      { localId: 'work', title: 'Work' },
      { localId: 'branch', title: 'Branch source' },
    ],
  };
  const offered = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(candidate)
    .expect(201);
  expect(
    await isolated.source.manager.countBy(ProjectMembership, {
      project: { id: projectId },
      user: { id: userId },
    }),
  ).toBe(0);
  const sid = randomUUID();
  await isolated.source.manager.insert(UserSession, {
    id: sid,
    user: await isolated.source.manager.findOneByOrFail(User, { id: userId }),
    refreshTokenHash: randomUUID(),
    expiresAt: new Date(Date.now() + 600000),
  });
  const recipientToken = await signToken(
    { sub: userId, sid, kind: 'access', generation: 0 },
    readEnvironment(),
  );
  const ownOffers = await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  expect(ownOffers.body.items).toContainEqual(
    expect.objectContaining({
      taskId: offered.body.receipt.taskId,
      userId,
      status: 'PENDING',
    }),
  );
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${offered.body.receipt.taskId}`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(404);
  const editTarget = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({ idempotencyKey: randomUUID(), task: { title: 'Offer by PATCH' } })
    .expect(201);
  const patchOffer = {
    idempotencyKey: randomUUID(),
    expectedRevision: 1,
    task: { assigneeUserIds: [userId] },
  };
  const editUrl = `/projects/${projectId}/task-submissions/${editTarget.body.receipt.taskId}`;
  await request(app.getHttpServer())
    .patch(editUrl)
    .auth(token, { type: 'bearer' })
    .send(patchOffer)
    .expect(200);
  await request(app.getHttpServer())
    .patch(editUrl)
    .auth(token, { type: 'bearer' })
    .send(patchOffer)
    .expect(200);
  const decline = {
    decision: 'DECLINE',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  await request(app.getHttpServer())
    .post(
      `/projects/${projectId}/tasks/${editTarget.body.receipt.taskId}/assignment-decision`,
    )
    .auth(recipientToken, { type: 'bearer' })
    .send(decline)
    .expect(201);
  const { reconciliationVersion } =
    await import('../src/notifications/queries/reconciliation-version.js');
  const versionBeforeCancellation = await reconciliationVersion(
    isolated.source.manager,
    userId,
  );
  await request(app.getHttpServer())
    .patch(editUrl)
    .auth(token, { type: 'bearer' })
    .send({
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
      task: { assigneeUserIds: [] },
    })
    .expect(200);
  expect(await reconciliationVersion(isolated.source.manager, userId)).not.toBe(
    versionBeforeCancellation,
  );
  const declinedRows = await queryRows<{ status: string }>(
    isolated.source.manager,
    'select status from task_assignees_uuid_rows where task_id=$1 and user_id=$2',
    [editTarget.body.receipt.taskId, userId],
  );
  expect(declinedRows).toEqual([{ status: 'CANCELLED' }]);
  const unavailable = await request(app.getHttpServer())
    .patch(editUrl)
    .auth(token, { type: 'bearer' })
    .send({
      expectedRevision: 3,
      idempotencyKey: randomUUID(),
      task: { assigneeUserIds: [randomUUID()] },
    })
    .expect(400);
  expect(unavailable.body.error.code).toBe('ASSIGNEE_UNAVAILABLE');
  const { AppWideTaskOffers1800000000013 } =
    await import('../src/database/migrations/0013-app-wide-task-offers.js');
  const migrationRunner = isolated.source.createQueryRunner();
  await migrationRunner.startTransaction();
  try {
    await expect(
      new AppWideTaskOffers1800000000013().down(migrationRunner),
    ).rejects.toMatchObject({ code: '23503' });
  } finally {
    await migrationRunner.rollbackTransaction();
    await migrationRunner.release();
  }
  const { deliverInbox: deliverOfferInbox } =
    await import('../src/notifications/deliver-inbox.js');
  const [nonMemberEvent] = await queryRows<{ id: string }>(
    isolated.source.manager,
    "select id from audit_events_uuid_rows where task_id=$1 and event_type='TASK_ASSIGNMENT_REQUESTED'",
    [offered.body.receipt.taskId],
  );
  if (!nonMemberEvent) throw new Error('Missing non-member offer event');
  await isolated.source.transaction((manager) =>
    deliverOfferInbox(manager, nonMemberEvent.id),
  );
  const inbox = await request(app.getHttpServer())
    .get('/notifications')
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  expect(JSON.stringify(inbox.body)).toContain('TASK_ASSIGNMENT_REQUESTED');
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .query({ taskId: offered.body.receipt.taskId })
    .auth(recipientToken, { type: 'bearer' })
    .expect(404);
  const branchRoot = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: { title: 'Branch to app user', assigneeUserIds: [actorUserId] },
      checklists: [{ localId: 'source', title: 'Offer branch' }],
    })
    .expect(201);
  await request(app.getHttpServer())
    .post(
      `/projects/${projectId}/tasks/${branchRoot.body.receipt.taskId}/assignment-decision`,
    )
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const nonMemberBranch = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: { title: 'Non-member offer branch', assigneeUserIds: [userId] },
      checklists: [{ localId: 'child', title: 'Child work' }],
      branchFrom: {
        checklistItemId: branchRoot.body.current.checklist[0].id,
        expectedRevision: 1,
      },
    })
    .expect(201);
  const branchOffer = await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  expect(branchOffer.body.items).toContainEqual(
    expect.objectContaining({
      taskId: nonMemberBranch.body.receipt.taskId,
      status: 'PENDING',
    }),
  );
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const created = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(candidate)
    .expect(201);
  const taskId: string = created.body.receipt.taskId;
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(404);
  const pending = await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  expect(pending.body.items).toContainEqual(
    expect.objectContaining({ taskId, status: 'PENDING', userId }),
  );
  const { deliverInbox } =
    await import('../src/notifications/deliver-inbox.js');
  const [requestEvent] = await queryRows<{ id: string }>(
    isolated.source.manager,
    "select id from audit_events_uuid_rows where resource_id=$1 and event_type='TASK_ASSIGNMENT_REQUESTED'",
    [
      pending.body.items.find(
        (row: { taskId: string }) => row.taskId === taskId,
      ).id,
    ],
  );
  if (!requestEvent) throw new Error('Missing request delivery intent');
  await db.transaction((manager) => deliverInbox(manager, requestEvent.id));
  await db.transaction((manager) => deliverInbox(manager, requestEvent.id));
  expect(
    await queryRows(
      isolated.source.manager,
      'select kind from notifications_uuid_rows where user_id=$1 and source_event_id=$2',
      [userId, requestEvent.id],
    ),
  ).toEqual([{ kind: 'TASK_ASSIGNMENT_REQUESTED' }]);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(404);
  const decision = {
    decision: 'ACCEPT',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  await isolated.source.query(
    "create function reject_assignment_acceptance() returns trigger language plpgsql as $$ begin if NEW.event_type='TASK_ASSIGNMENT_ACCEPTED' then raise exception 'acceptance delivery failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_assignment_acceptance before insert on event_deliveries for each row execute function reject_assignment_acceptance()',
  );
  try {
    await request(app.getHttpServer())
      .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
      .auth(recipientToken, { type: 'bearer' })
      .send(decision)
      .expect(500);
    const { WorkspaceMember } =
      await import('../src/workspaces/entities/workspace-member.entity.js');
    expect(
      await isolated.source.manager.countBy(WorkspaceMember, {
        workspace: { id: workspaceId },
        user: { id: userId },
      }),
    ).toBe(0);
    expect(
      await isolated.source.manager.countBy(ProjectMembership, {
        project: { id: projectId },
        user: { id: userId },
      }),
    ).toBe(0);
    const pendingAfterFailure = await request(app.getHttpServer())
      .get(`/projects/${projectId}/assignment-requests`)
      .auth(recipientToken, { type: 'bearer' })
      .expect(200);
    expect(pendingAfterFailure.body.items).toContainEqual(
      expect.objectContaining({ taskId, status: 'PENDING', revision: 1 }),
    );
  } finally {
    await isolated.source.query(
      'drop trigger reject_assignment_acceptance on event_deliveries',
    );
    await isolated.source.query('drop function reject_assignment_acceptance()');
  }
  const accepted = await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipientToken, { type: 'bearer' })
    .send(decision)
    .expect(201);
  expect(accepted.body).toMatchObject({
    taskId,
    status: 'ACCEPTED',
    revision: 2,
  });
  expect(accepted.body.decidedAt).toBeTruthy();
  const replay = await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipientToken, { type: 'bearer' })
    .send(decision)
    .expect(201);
  expect(replay.body).toEqual({ ...accepted.body, replayed: true });
  const { WorkspaceMember } =
    await import('../src/workspaces/entities/workspace-member.entity.js');
  const workspaceMembers = await isolated.source.manager.find(WorkspaceMember, {
    where: { workspace: { id: workspaceId }, user: { id: userId } },
    relations: { role: true },
  });
  const projectMembers = await isolated.source.manager.find(ProjectMembership, {
    where: { project: { id: projectId }, user: { id: userId } },
    relations: { role: true },
  });
  expect(workspaceMembers).toHaveLength(1);
  expect(projectMembers).toHaveLength(1);
  expect(workspaceMembers[0]).toMatchObject({
    active: true,
    role: { name: 'Member' },
  });
  expect(projectMembers[0]).toMatchObject({
    active: true,
    role: { name: 'Member' },
  });

  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  await request(app.getHttpServer())
    .post(
      `/projects/${projectId}/checklist/${created.body.current.checklist[0].id}/commands`,
    )
    .auth(recipientToken, { type: 'bearer' })
    .send({
      action: 'SUBMIT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const rootDetail = await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  const branchSource = rootDetail.body.checklist.find(
    (row: { title: string }) => row.title === 'Branch source',
  );
  const branched = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(recipientToken, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      task: { title: 'User-selected branch', assigneeUserIds: [actorUserId] },
      checklists: [{ localId: 'child', title: 'Child work' }],
      branchFrom: {
        checklistItemId: branchSource.id,
        expectedRevision: branchSource.revision,
      },
    })
    .expect(201);
  const branchRequests = await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .query({ taskId: branched.body.receipt.taskId })
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(branchRequests.body.items).toContainEqual(
    expect.objectContaining({ userId: actorUserId, status: 'PENDING' }),
  );
  const form = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(form.body.task.assigneeUserIds).toEqual([userId]);
  expect(form.body.task).not.toHaveProperty('assigneeMembershipIds');
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: form.body.expectedRevision,
      task: { assigneeUserIds: [] },
    })
    .expect(200);
  await request(app.getHttpServer())
    .get(`/projects/${projectId}/tasks/${taskId}`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(404);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipientToken, { type: 'bearer' })
    .send(decision)
    .expect(409);
  const current = await request(app.getHttpServer())
    .get(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  await request(app.getHttpServer())
    .patch(`/projects/${projectId}/task-submissions/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: current.body.expectedRevision,
      task: { assigneeUserIds: [userId] },
    })
    .expect(200);
  const again = await request(app.getHttpServer())
    .get(`/projects/${projectId}/assignment-requests`)
    .auth(recipientToken, { type: 'bearer' })
    .expect(200);
  const invitation = again.body.items.find(
    (row: { taskId: string }) => row.taskId === taskId,
  );
  const outcomes = await Promise.all(
    ['ACCEPT', 'DECLINE'].map((value) =>
      request(app.getHttpServer())
        .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
        .auth(recipientToken, { type: 'bearer' })
        .send({
          decision: value,
          expectedRevision: invitation.revision,
          idempotencyKey: randomUUID(),
        }),
    ),
  );
  expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([201, 409]);
  const workspaceMember = workspaceMembers[0];
  const projectMember = projectMembers[0];
  if (!workspaceMember || !projectMember)
    throw new Error('Missing accepted memberships');
  // A replay cannot restore revoked access; a new pending offer can join again.
  await isolated.source.manager.update(
    WorkspaceMember,
    { id: workspaceMember.id },
    { active: false },
  );
  await isolated.source.manager.update(
    ProjectMembership,
    { id: projectMember.id },
    { active: false },
  );
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${taskId}/assignment-decision`)
    .auth(recipientToken, { type: 'bearer' })
    .send(decision)
    .expect(404);
  expect(
    await isolated.source.manager.countBy(ProjectMembership, {
      project: { id: projectId },
      user: { id: userId },
      active: true,
    }),
  ).toBe(0);
  await request(app.getHttpServer())
    .post(
      `/projects/${projectId}/tasks/${nonMemberBranch.body.receipt.taskId}/assignment-decision`,
    )
    .auth(recipientToken, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  expect(
    await isolated.source.manager.countBy(WorkspaceMember, {
      workspace: { id: workspaceId },
      user: { id: userId },
      active: true,
    }),
  ).toBe(1);
  expect(
    await isolated.source.manager.countBy(ProjectMembership, {
      project: { id: projectId },
      user: { id: userId },
      active: true,
    }),
  ).toBe(1);
  const ownerMembership = await isolated.source.manager.findOneOrFail(
    ProjectMembership,
    {
      where: { project: { id: projectId }, user: { id: actorUserId } },
      relations: { role: true },
    },
  );
  expect(ownerMembership.role?.name).toBe('Owner');
});

it('creates children only through linked checklist branches and preserves nested ancestry', async () => {
  const create = (body: object) =>
    request(app.getHttpServer())
      .post(`/projects/${projectId}/task-submissions`)
      .auth(token, { type: 'bearer' })
      .send(body);
  const root = await create(payload()).expect(201);
  const rootId: string = root.body.receipt.taskId;
  const rootRevision: number = root.body.current.revision;
  for (const parentTaskId of [rootId, null]) {
    await create({
      ...payload(),
      task: { ...payload().task, parentTaskId },
    }).expect(400);
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}/task-submissions/${rootId}`)
      .auth(token, { type: 'bearer' })
      .send({
        idempotencyKey: randomUUID(),
        expectedRevision: rootRevision,
        task: { title: 'Rejected edit', parentTaskId },
      })
      .expect(400);
    await request(app.getHttpServer())
      .post(`/projects/${projectId}/tasks/${rootId}/move`)
      .auth(token, { type: 'bearer' })
      .send({ expectedRevision: rootRevision, rank: 19, parentTaskId })
      .expect(400);
  }
  await acceptOwnTask(rootId);
  const branch = {
    ...payload(),
    branchFrom: {
      checklistItemId: root.body.current.checklist[0].id,
      expectedRevision: root.body.current.checklist[0].revision,
    },
  };
  await create({
    ...branch,
    task: { ...branch.task, parentTaskId: rootId },
  }).expect(400);
  await request(app.getHttpServer())
    .post(
      `/projects/${projectId}/checklist/${branch.branchFrom.checklistItemId}/branch`,
    )
    .auth(token, { type: 'bearer' })
    .send({ ...branch, task: { ...branch.task, parentTaskId: rootId } })
    .expect(400);
  const concurrent = await Promise.all([create(branch), create(branch)]);
  for (const result of concurrent) expect(result.status).toBe(201);
  expect(concurrent[0].body.receipt.taskId).toBe(
    concurrent[1].body.receipt.taskId,
  );
  const child = concurrent[0].body;
  const childId: string = child.receipt.taskId;
  expect(child.current.parentTaskId).toBe(rootId);
  await acceptOwnTask(childId);
  const grandchild = await create({
    ...payload(),
    branchFrom: {
      checklistItemId: child.current.checklist[0].id,
      expectedRevision: child.current.checklist[0].revision,
    },
  }).expect(201);
  expect(grandchild.body.current.parentTaskId).toBe(childId);
  const read = (id: string) =>
    request(app.getHttpServer())
      .get(`/projects/${projectId}/tasks/${id}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
  const before = await read(childId);
  for (const parentTaskId of [null, grandchild.body.receipt.taskId, rootId]) {
    await request(app.getHttpServer())
      .post(`/projects/${projectId}/tasks/${childId}/move`)
      .auth(token, { type: 'bearer' })
      .send({ expectedRevision: before.body.revision, rank: 19, parentTaskId })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/projects/${projectId}/task-submissions/${childId}`)
      .auth(token, { type: 'bearer' })
      .send({
        idempotencyKey: randomUUID(),
        expectedRevision: before.body.revision,
        task: { title: 'Rejected child edit', parentTaskId },
      })
      .expect(400);
  }
  const after = await read(childId);
  expect(after.body).toEqual(before.body);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks/${childId}/move`)
    .auth(token, { type: 'bearer' })
    .send({ expectedRevision: after.body.revision, rank: 19 })
    .expect(201);
  const reordered = await read(childId);
  expect(reordered.body).toMatchObject({ parentTaskId: rootId, rank: 19 });
  expect(reordered.body.checklist[0]).toMatchObject({
    id: child.current.checklist[0].id,
    linkedChildTaskId: grandchild.body.receipt.taskId,
  });
  const parent = await read(rootId);
  expect(parent.body.checklist[0]).toMatchObject({
    id: root.body.current.checklist[0].id,
    linkedChildTaskId: childId,
  });
  expect(parent.body.parentTaskId).toBeNull();
});

async function recursiveProject() {
  const database = new Database();
  Object.defineProperty(database, 'dataSource', { value: isolated.source });
  const project = await new ProjectsService(database).create(
    actorUserId,
    workspaceId,
    {
      name: `Recursive ${randomUUID()}`,
      timezone: 'UTC',
      plannedStartDate: '2026-11-09',
    },
  );
  const path = `/projects/${project.id}`;
  const create = (body: object) =>
    request(app.getHttpServer())
      .post(`${path}/task-submissions`)
      .auth(token, { type: 'bearer' })
      .send(body);
  const read = (taskId: string) =>
    request(app.getHttpServer())
      .get(`${path}/tasks/${taskId}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
  const accept = (taskId: string) =>
    request(app.getHttpServer())
      .post(`${path}/tasks/${taskId}/assignment-decision`)
      .auth(token, { type: 'bearer' })
      .send({
        decision: 'ACCEPT',
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
      })
      .expect(201);
  const task = { title: 'Recursive work', assigneeUserIds: [actorUserId] };
  const branch = (
    source: { id: string; revision: number },
    checklists: object[],
  ) =>
    create({
      idempotencyKey: randomUUID(),
      task,
      checklists,
      branchFrom: {
        checklistItemId: source.id,
        expectedRevision: source.revision,
      },
    });
  return { path, create, read, accept, task, branch };
}

it('derives nested branch status/progress and rejects every manual action or placement without writes', async () => {
  const context = await recursiveProject();
  const root = await context
    .create({
      idempotencyKey: randomUUID(),
      task: context.task,
      checklists: [{ localId: 'source', title: 'Source' }],
    })
    .expect(201);
  await context.accept(root.body.receipt.taskId);
  const child = await context
    .branch(root.body.current.checklist[0], [
      { localId: 'nested', title: 'Nested' },
    ])
    .expect(201);
  await context.accept(child.body.receipt.taskId);
  const grandchild = await context
    .branch(child.body.current.checklist[0], [
      { localId: 'leaf', title: 'Leaf' },
      { localId: 'other', title: 'Other leaf' },
    ])
    .expect(201);
  await context.accept(grandchild.body.receipt.taskId);
  const taskIds: string[] = [
    root.body.receipt.taskId,
    child.body.receipt.taskId,
    grandchild.body.receipt.taskId,
  ];
  const leafId: string = grandchild.body.current.checklist[0].id;
  const otherLeafId: string = grandchild.body.current.checklist[1].id;
  const sources = [
    root.body.current.checklist[0].id,
    child.body.current.checklist[0].id,
  ];
  const command = (id: string, body: object) =>
    request(app.getHttpServer())
      .post(`${context.path}/checklist/${id}/commands`)
      .auth(token, { type: 'bearer' })
      .send(body);
  const check = async (stage: string, percent: number) => {
    for (const [index, taskId] of taskIds.entries()) {
      const result = await context.read(taskId);
      expect(result.body).toMatchObject({ stage, percent });
      if (index < 2) {
        const source = result.body.checklist[0];
        expect(source).toMatchObject({
          effectiveStage: stage,
          progress: { stage, percent },
          linkedChildTaskId: taskIds[index + 1],
        });
        expect(source.statusId).toBeNull();
        expect(
          source.capabilities.every(
            (item: { allowed: boolean }) => !item.allowed,
          ),
        ).toBe(true);
      }
    }
  };
  await check('TODO', 0);
  for (const sourceId of sources) {
    for (const action of [
      'MOVE',
      'PLACE',
      'SUBMIT',
      'ACCEPT',
      'REJECT',
      'WITHDRAW',
      'REOPEN',
    ]) {
      const rejected = await command(sourceId, {
        action,
        expectedRevision: 2,
        idempotencyKey: randomUUID(),
        ...(action === 'PLACE' ? { placement: { beforeItemId: null } } : {}),
        ...(action === 'REOPEN' ? { note: 'Cannot reopen summary' } : {}),
      }).expect(409);
      expect(rejected.body.error.code).toBe('BRANCHED_SOURCE_NOT_EXECUTABLE');
    }
  }
  const beforeEdit = await context.read(taskIds[0]!);
  await request(app.getHttpServer())
    .patch(`${context.path}/task-submissions/${taskIds[0]}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: beforeEdit.body.revision,
      checklists: [
        { localId: 'extra', title: 'Must roll back' },
        { id: sources[0], expectedRevision: 2 },
      ],
    })
    .expect(409);
  expect((await context.read(taskIds[0]!)).body).toEqual(beforeEdit.body);
  const move = {
    action: 'MOVE',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  await command(leafId, move).expect(201);
  await check('TODO', 0);
  await command(otherLeafId, { ...move, idempotencyKey: randomUUID() }).expect(
    201,
  );
  await check('IN_PROGRESS', 0);
  await command(leafId, {
    action: 'SUBMIT',
    expectedRevision: 2,
    idempotencyKey: randomUUID(),
  }).expect(201);
  await check('IN_PROGRESS', 0);
  await command(otherLeafId, {
    action: 'SUBMIT',
    expectedRevision: 2,
    idempotencyKey: randomUUID(),
  }).expect(201);
  await check('IN_REVIEW', 0);
  await command(leafId, {
    action: 'ACCEPT',
    expectedRevision: 3,
    idempotencyKey: randomUUID(),
  }).expect(201);
  await check('IN_REVIEW', 50);
  await command(otherLeafId, {
    action: 'ACCEPT',
    expectedRevision: 3,
    idempotencyKey: randomUUID(),
  }).expect(201);
  await check('DONE', 100);
  await command(leafId, {
    action: 'REOPEN',
    expectedRevision: 4,
    idempotencyKey: randomUUID(),
    note: 'Inspect descendants',
  }).expect(201);
  await check('IN_PROGRESS', 50);
  // Only leaf transitions are persisted; summary state is always calculated.
  const { Checklist } =
    await import('../src/tasks/entities/checklist.entity.js');
  for (const id of sources) {
    const source = await isolated.source.manager.findOneByOrFail(Checklist, {
      id,
    });
    expect(source).toMatchObject({
      effectiveStage: null,
      rank: 0,
      revision: 2,
    });
  }
  const replay = await command(leafId, move).expect(201);
  expect(replay.body.replayed).toBe(true);
  expect(replay.body.current.effectiveStage).toBe('IN_PROGRESS');
});

it('recalculates recursive branch dates and critical path atomically while keeping sources read-only', async () => {
  const context = await recursiveProject();
  const root = await context
    .create({
      idempotencyKey: randomUUID(),
      task: context.task,
      checklists: [
        { localId: 'source', title: 'Source' },
        { localId: 'after', title: 'After branch' },
      ],
      dependencies: [
        { predecessor: 'source', successor: 'after', type: 'FS', lagDays: 0 },
      ],
    })
    .expect(201);
  await context.accept(root.body.receipt.taskId);
  const child = await context
    .branch(root.body.current.checklist[0], [
      { localId: 'nested', title: 'Nested' },
    ])
    .expect(201);
  await context.accept(child.body.receipt.taskId);
  const grandchild = await context
    .branch(child.body.current.checklist[0], [
      { localId: 'short', title: 'Short', durationDays: 1 },
      {
        localId: 'long',
        title: 'Long',
        durationDays: 3,
        earliestStartDate: '2026-11-16',
      },
    ])
    .expect(201);
  const sourceId: string = root.body.current.checklist[0].id;
  const nestedId: string = child.body.current.checklist[0].id;
  const leafId: string = grandchild.body.current.checklist[1].id;
  const gantt = (runId?: string) =>
    request(app.getHttpServer())
      .get(`${context.path}/schedule/gantt`)
      .auth(token, { type: 'bearer' })
      .query(runId ? { runId } : {})
      .expect(200);
  const before = await gantt();
  const row = (
    body: {
      items: Array<{
        id: string;
        earlyFinish: string;
        earlyStart: string;
        critical: boolean;
        totalFloatDays: number;
      }>;
    },
    id: string,
  ) => body.items.find((item) => item.id === id)!;
  for (const id of [
    sourceId,
    nestedId,
    child.body.receipt.taskId,
    grandchild.body.receipt.taskId,
  ])
    expect(row(before.body, id)).toMatchObject({
      earlyFinish: '2026-11-19',
      critical: true,
      totalFloatDays: 0,
    });
  expect(row(before.body, root.body.current.checklist[1].id).earlyStart).toBe(
    '2026-11-19',
  );
  const override = (id: string, durationDays: number, expectedRevision = 1) =>
    request(app.getHttpServer())
      .put(`${context.path}/schedule/items/checklist/${id}`)
      .auth(token, { type: 'bearer' })
      .send({
        durationDays,
        earliestStartDate: '2026-11-16',
        manualStartDate: null,
        manualFinishDate: null,
        expectedRevision,
        idempotencyKey: randomUUID(),
        reason: 'Recursive duration change',
      });
  for (const id of [sourceId, nestedId]) {
    const rejected = await override(id, 5, 2).expect(409);
    expect(rejected.body.error.code).toBe('BRANCHED_SOURCE_READ_ONLY');
  }
  const runsBeforeFailure = await request(app.getHttpServer())
    .get(`${context.path}/schedule/runs`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  const changed = await override(leafId, 5).expect(200);
  const after = await gantt();
  expect(after.body.runId).not.toBe(before.body.runId);
  for (const id of [
    sourceId,
    nestedId,
    child.body.receipt.taskId,
    grandchild.body.receipt.taskId,
  ])
    expect(row(after.body, id)).toMatchObject({
      earlyFinish: '2026-11-23',
      critical: true,
      totalFloatDays: 0,
    });
  expect(row(after.body, root.body.current.checklist[1].id).earlyStart).toBe(
    '2026-11-23',
  );
  expect((await gantt(before.body.runId)).body).toEqual(before.body);
  // A contradictory manual envelope fails calculation and retains every prior result/input.
  await request(app.getHttpServer())
    .patch(`${context.path}/task-submissions/${grandchild.body.receipt.taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      idempotencyKey: randomUUID(),
      expectedRevision: grandchild.body.current.revision,
      task: { manualFinishDate: '2026-11-10' },
    })
    .expect(409);
  expect((await gantt()).body).toEqual(after.body);
  const runsAfterFailure = await request(app.getHttpServer())
    .get(`${context.path}/schedule/runs`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(runsAfterFailure.body.length).toBe(runsBeforeFailure.body.length + 1);
  const current = await context.read(grandchild.body.receipt.taskId);
  expect(current.body.manualFinishDate).toBeNull();
  expect(Number(current.body.checklist[1].durationDays)).toBe(5);
  expect(changed.body.replayed).toBe(false);
  await context
    .create({
      idempotencyKey: randomUUID(),
      task: context.task,
      checklists: [
        {
          localId: 'competitor',
          title: 'Long independent path',
          durationDays: 30,
        },
      ],
    })
    .expect(201);
  const competing = await gantt();
  for (const id of [
    sourceId,
    nestedId,
    child.body.receipt.taskId,
    grandchild.body.receipt.taskId,
  ]) {
    expect(row(competing.body, id).critical).toBe(false);
    expect(row(competing.body, id).totalFloatDays).toBeGreaterThan(0);
  }
  const finalOverride = await override(leafId, 35, 2).expect(200);
  const explicitInput = {
    expectedRevision: finalOverride.body.current.inputRevision,
    idempotencyKey: randomUUID(),
  };
  const calculate = () =>
    request(app.getHttpServer())
      .post(`${context.path}/schedule/runs`)
      .auth(token, { type: 'bearer' })
      .send(explicitInput)
      .expect(201);
  const explicit = await calculate();
  expect(explicit.body.current.inputRevision).toBe(
    explicitInput.expectedRevision + 1,
  );
  expect((await calculate()).body.receipt).toEqual(explicit.body.receipt);
  const driving = await gantt();
  for (const id of [
    sourceId,
    nestedId,
    child.body.receipt.taskId,
    grandchild.body.receipt.taskId,
  ])
    expect(row(driving.body, id)).toMatchObject({
      critical: true,
      totalFloatDays: 0,
    });
});
