import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { changeRequestHttpFixture } from './support/change-request-http-fixture.js';
import {
  objectBody,
  stringField,
  assertSourceResponse,
} from './support/source-response-schema.js';
import { deliverInbox } from '../src/notifications/deliver-inbox.js';

let f: Awaited<ReturnType<typeof changeRequestHttpFixture>>;

beforeAll(async () => {
  f = await changeRequestHttpFixture();
});

afterAll(async () => {
  await f?.close();
});

const auth = (actor: number) => ({
  token: f.tokens[actor]!,
  options: { type: 'bearer' as const },
});

async function create(actor = 3, task?: string) {
  const a = auth(actor);
  const result = await request(f.server)
    .post(`${f.prefix}/change-requests/tasks/${task ?? f.leaf.id}`)
    .auth(a.token, a.options)
    .send({
      title: 'Design correction',
      reason: 'Existing detail conflicts',
      impactType: 'SCOPE',
      proposedChanges: 'Clarify the detail',
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  return stringField(result.body, 'requestId');
}

async function read(id: string, actor: number) {
  const a = auth(actor);
  const result = await request(f.server)
    .get(`${f.prefix}/change-requests/${id}`)
    .auth(a.token, a.options)
    .expect(200);
  assertSourceResponse('ChangeRequestsController_read', result.body);
  expect(JSON.stringify(result.body)).not.toMatch(
    /pkid|passwordHash|password_hash/,
  );
  return objectBody(result.body);
}

function command(
  id: string,
  actor: number,
  action: string,
  expectedRevision: number,
  key = randomUUID(),
) {
  const a = auth(actor);
  return request(f.server)
    .post(`${f.prefix}/change-requests/${id}/commands`)
    .auth(a.token, a.options)
    .send({
      action,
      reason: `${action} explanation`,
      expectedRevision,
      idempotencyKey: key,
    });
}

it('routes one request through three reportees and back down, permits return, and requires original requester acceptance', async () => {
  const id = await create();
  expect(await read(id, 2)).toMatchObject({
    status: 'OPEN',
    currentResponsibleUserId: f.ids[2],
    currentLevel: 0,
  });
  await request(f.server)
    .get(`${f.prefix}/change-requests/${id}`)
    .auth(f.tokens[0]!, { type: 'bearer' })
    .expect(404);
  await command(id, 3, 'ESCALATE', 1).expect(403);
  await command(id, 2, 'ESCALATE', 1).expect(201);
  expect(await read(id, 1)).toMatchObject({
    status: 'ESCALATED',
    currentResponsibleUserId: f.ids[1],
    currentLevel: 1,
  });
  await command(id, 1, 'ESCALATE', 2).expect(201);
  const root = await read(id, 0);
  expect(root).toMatchObject({
    currentResponsibleUserId: f.ids[0],
    currentLevel: 2,
  });
  expect(objectBody(root.capabilities).ESCALATE).toBe(false);
  await command(id, 0, 'ESCALATE', 3).expect(403);
  await command(id, 0, 'PROPOSE_RESOLUTION', 3).expect(201);
  await command(id, 3, 'ACCEPT', 4).expect(403);
  await command(id, 1, 'PASS_DOWN', 4).expect(201);
  await command(id, 2, 'RETURN', 5).expect(201);
  expect(await read(id, 1)).toMatchObject({
    currentLevel: 1,
    status: 'ESCALATED',
  });
  await command(id, 1, 'PROPOSE_RESOLUTION', 6).expect(201);
  await command(id, 2, 'PASS_DOWN', 7).expect(201);
  expect(await read(id, 3)).toMatchObject({
    status: 'RESOLUTION_PROPOSED',
    currentLevel: -1,
    currentResponsibleUserId: f.ids[3],
  });
  const key = randomUUID();
  const accepted = await command(id, 3, 'ACCEPT', 8, key).expect(201);
  assertSourceResponse('ChangeRequestsController_command', accepted.body);
  const replay = await command(id, 3, 'ACCEPT', 8, key).expect(201);
  expect(replay.body).toEqual(accepted.body);
  expect(await read(id, 3)).toMatchObject({ status: 'RESOLVED', revision: 9 });
  await command(id, 3, 'REOPEN', 9).expect(201);
  const final = await read(id, 2);
  expect(final).toMatchObject({
    status: 'OPEN',
    currentLevel: 0,
    resolution: null,
    resolvedAt: null,
  });
  const list = await request(f.server)
    .get(`${f.prefix}/change-requests?status=OPEN&taskId=${f.leaf.id}&limit=10`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('ChangeRequestsController_list', list.body);
  expect(list.body.items).toEqual(
    expect.arrayContaining([expect.objectContaining({ id })]),
  );
  const events = await f.database.source.query(
    "select id from audit_events where resource_id=$1 and event_type='CHANGE_REQUEST_PROPOSE_RESOLUTION' order by created_at",
    [id],
  );
  for (const event of events)
    await f.database.source.transaction((m) => deliverInbox(m, event.id));
  const notifications = await f.database.source.query(
    'select u.id from notifications n join users u on u.pkid=n.user_pkid where n.source_event_id=$1',
    [events[0].id],
  );
  expect(notifications).toContainEqual({ id: f.ids[1] });
});

it('requires accepted linked work before returning a solution and keeps task execution independent', async () => {
  const id = await create();
  await command(id, 2, 'REQUIRE_WORK', 1).expect(201);
  await command(id, 2, 'PROPOSE_RESOLUTION', 2).expect(409);
  const task = await f.createTask(2, 2, 'Resolution work', undefined, {
    relatedChangeRequestId: id,
    requiredForResolution: true,
  });
  const awaiting = await read(id, 2);
  expect(awaiting).toMatchObject({ status: 'AWAITING_WORK', revision: 3 });
  expect(awaiting.linkedTasks).toEqual([
    { taskId: task.id, requiredForResolution: true, completed: false },
  ]);
  await command(id, 2, 'PROPOSE_RESOLUTION', 3).expect(409);
  const workflow = `${f.prefix}/checklist/${task.checklistId}/commands`;
  for (const [index, action] of ['SUBMIT', 'ACCEPT'].entries())
    await request(f.server)
      .post(workflow)
      .auth(f.tokens[2]!, { type: 'bearer' })
      .send({
        action,
        expectedRevision: index + 1,
        idempotencyKey: randomUUID(),
      })
      .expect(201);
  const form = await request(f.server)
    .get(`${f.prefix}/task-submissions/${task.id}`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .expect(200);
  expect(form.body).toMatchObject({
    relatedChangeRequestId: id,
    requiredForResolution: true,
  });
  await command(id, 2, 'PROPOSE_RESOLUTION', 3).expect(201);
  await command(id, 3, 'ACCEPT', 4).expect(201);
  const entry = await f.database.source.query(
    'select effective_stage from checklists where id=$1',
    [f.leaf.checklistId],
  );
  expect(entry[0].effective_stage).toBe('TODO');
  expect(await read(id, 3)).toMatchObject({ status: 'RESOLVED' });
});

it('rejects obsolete checklist/specialist commands, outsiders, invalid task links, and conflicting decisions', async () => {
  const id = await create();
  await request(f.server)
    .post(`${f.prefix}/change-requests/tasks/${f.leaf.id}`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .send({
      title: 'Bad',
      reason: 'Bad',
      impactType: 'SCOPE',
      proposedChanges: 'Bad',
      checklistItemId: f.leaf.checklistId,
      idempotencyKey: randomUUID(),
    })
    .expect(400);
  await command(id, 2, 'ASSIGN_REVIEWER', 1).expect(400);
  await request(f.server)
    .get(`${f.prefix}/change-requests/${id}`)
    .auth(f.tokens[4]!, { type: 'bearer' })
    .expect(404);
  const results = await Promise.all([
    command(id, 2, 'CLOSE', 1),
    command(id, 2, 'PROPOSE_RESOLUTION', 1),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const activity = await f.database.source.query(
    "select id from audit_events where resource_id=$1 and event_type in ('CHANGE_REQUEST_CLOSE','CHANGE_REQUEST_PROPOSE_RESOLUTION')",
    [id],
  );
  expect(activity).toHaveLength(1);
  const raised = await create(2, f.leaf.id);
  expect(await read(raised, 1)).toMatchObject({
    currentResponsibleUserId: f.ids[1],
    route: [{ taskId: f.middle.id, userId: f.ids[1] }],
  });
});

it('requires explicit transfer after a reportee change and preserves the previous route in audit history', async () => {
  const task = await f.createTask(2, 3, 'Reassignment task');
  const id = await create(3, task.id);
  const memberships = await f.database.source.query(
    'select id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
    [f.projectId, f.ids[1]],
  );
  await request(f.server)
    .post(`${f.prefix}/tasks/${task.id}/reportee`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .send({
      membershipId: memberships[0].id,
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  await command(id, 2, 'PROPOSE_RESOLUTION', 1).expect(403);
  const before = await read(id, 1);
  expect(objectBody(before.capabilities).TRANSFER).toBe(true);
  await command(id, 1, 'PROPOSE_RESOLUTION', 1).expect(403);
  await command(id, 1, 'TRANSFER', 1).expect(201);
  expect(await read(id, 1)).toMatchObject({
    currentResponsibleUserId: f.ids[1],
    revision: 2,
  });
  const events = await f.database.source.query(
    `select "before","after" from audit_events where resource_id=$1 and event_type='CHANGE_REQUEST_TRANSFER'`,
    [id],
  );
  expect(events[0].before.route).toEqual([
    { taskId: task.id, userId: f.ids[2] },
  ]);
  expect(events[0].after.route).toEqual([
    { taskId: task.id, userId: f.ids[1] },
  ]);
});

it('keeps required work mandatory across escalation and rejects unrelated task creation atomically', async () => {
  const id = await create();
  await command(id, 2, 'REQUIRE_WORK', 1).expect(201);
  await command(id, 2, 'ESCALATE', 2).expect(201);
  expect(await read(id, 1)).toMatchObject({
    workRequired: true,
    status: 'ESCALATED',
  });
  await command(id, 1, 'PROPOSE_RESOLUTION', 3).expect(409);
  const before = await f.database.source.query(
    'select count(*)::int count from tasks',
  );
  await request(f.server)
    .post(`${f.prefix}/task-submissions`)
    .auth(f.tokens[1]!, { type: 'bearer' })
    .send({
      task: { title: 'Invalid link' },
      relatedChangeRequestId: randomUUID(),
      requiredForResolution: true,
      idempotencyKey: randomUUID(),
    })
    .expect(404);
  expect(
    await f.database.source.query('select count(*)::int count from tasks'),
  ).toEqual(before);
});

it('round-trips JSON and multipart files, discussion edits, retries and guarded binary content', async () => {
  const id = await create();
  const path = `${f.prefix}/change-requests/${id}`;
  const bytes = Buffer.from('isolated-request-file\n');
  const payload = {
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
    body: 'Supporting evidence',
  };
  const input = {
    ...payload,
    fileName: 'detail.bin',
    contentType: 'application/octet-stream',
    bytesBase64: bytes.toString('base64'),
  };
  const json = await request(f.server)
    .post(`${path}/files`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .send(input)
    .expect(201);
  const count = f.storage.objects.size;
  const retry = await request(f.server)
    .post(`${path}/files`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .send(input)
    .expect(201);
  expect(retry.body).toEqual(json.body);
  expect(f.storage.objects.size).toBe(count);
  const multipart = await request(f.server)
    .post(`${path}/files/multipart`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .field(
      'payload',
      JSON.stringify({ ...payload, idempotencyKey: randomUUID() }),
    )
    .attach('file', bytes, {
      filename: 'detail.bin',
      contentType: 'application/octet-stream',
    })
    .expect(201);
  for (const response of [json, multipart]) {
    const attachmentId = stringField(response.body, 'attachmentId');
    const content = `${f.prefix}/change-requests/files/${attachmentId}/content`;
    const download = await request(f.server)
      .get(content)
      .auth(f.tokens[3]!, { type: 'bearer' })
      .expect(200);
    expect(download.body).toEqual(bytes);
    await request(f.server)
      .get(content)
      .auth(f.tokens[4]!, { type: 'bearer' })
      .expect(404);
  }
  const messageId = stringField(json.body, 'messageId');
  await request(f.server)
    .patch(`${path}/messages/${messageId}`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .send({
      body: 'Not my message',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(403);
  await request(f.server)
    .patch(`${path}/messages/${messageId}`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .send({
      body: 'Updated evidence',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(200);
  await request(f.server)
    .patch(`${path}/messages/${messageId}`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .send({ body: null, expectedRevision: 2, idempotencyKey: randomUUID() })
    .expect(200);
  await request(f.server)
    .get(
      `${f.prefix}/change-requests/files/${stringField(json.body, 'attachmentId')}/content`,
    )
    .auth(f.tokens[3]!, { type: 'bearer' })
    .expect(410);
  const messages = await request(f.server)
    .get(`${path}/messages?limit=10`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('ChangeRequestsController_messages', messages.body);
  expect(JSON.stringify(messages.body)).not.toMatch(/pkid|storageKey|sha256/);
  const map = await request(f.server)
    .get(`${path}/impact-map`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .expect(200);
  expect(map.body.nodes).toContainEqual({
    id: f.leaf.id,
    kind: 'task',
    title: null,
  });
  expect(await read(id, 3)).toMatchObject({ status: 'OPEN', revision: 1 });
});

it('rechecks discovered identities after a concurrent reportee replacement without reversing lock order', async () => {
  const { lockIdentity, lockProject } =
    await import('../src/database/locks.js');
  const task = await f.createTask(2, 3, 'Concurrent reassignment');
  const id = await create(3, task.id);
  const runner = f.database.source.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    await lockIdentity(runner.manager, f.ids[0]!);
    await lockProject(runner.manager, f.projectId);
    const owner = await runner.query('select pg_backend_pid() pid');
    await runner.query(
      'update tasks set reportee_user_pkid=(select pkid from users where id=$1) where id=$2',
      [f.ids[0], task.id],
    );
    const response = command(id, 2, 'PROPOSE_RESOLUTION', 1).then(
      (result) => result,
    );
    let blocked = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const rows = await f.database.source.query(
        'select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) blocked',
        [owner[0].pid],
      );
      if (rows[0].blocked) {
        blocked = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(blocked).toBe(true);
    await runner.commitTransaction();
    const result = await response;
    expect(result.status).toBe(409);
    expect(objectBody(result.body).error).toMatchObject({
      code: 'AUTHORIZATION_CHANGED_RETRY',
    });
    expect(await read(id, 0)).toMatchObject({ revision: 1, status: 'OPEN' });
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
  }
});

it('lets a receiving reportee require local work before passing a higher answer down', async () => {
  const id = await create();
  await command(id, 2, 'ESCALATE', 1).expect(201);
  await command(id, 1, 'PROPOSE_RESOLUTION', 2).expect(201);
  const received = await read(id, 2);
  expect(objectBody(received.capabilities).REQUIRE_WORK).toBe(true);
  await command(id, 2, 'REQUIRE_WORK', 3).expect(201);
  const task = await f.createTask(2, 2, 'Implement higher answer', undefined, {
    relatedChangeRequestId: id,
    requiredForResolution: true,
  });
  await command(id, 2, 'PROPOSE_RESOLUTION', 5).expect(409);
  for (const [index, action] of ['SUBMIT', 'ACCEPT'].entries())
    await request(f.server)
      .post(`${f.prefix}/checklist/${task.checklistId}/commands`)
      .auth(f.tokens[2]!, { type: 'bearer' })
      .send({
        action,
        expectedRevision: index + 1,
        idempotencyKey: randomUUID(),
      })
      .expect(201);
  await command(id, 2, 'PROPOSE_RESOLUTION', 5).expect(201);
  await command(id, 3, 'ACCEPT', 6).expect(201);
  expect(await read(id, 3)).toMatchObject({ status: 'RESOLVED', revision: 7 });
});

it('keeps list visibility aligned with detail after responsibility returns to the requester', async () => {
  const task = await f.createTask(2, 3, 'Returned responsibility privacy');
  const id = await create(3, task.id);
  await command(id, 2, 'PROPOSE_RESOLUTION', 1).expect(201);
  const memberships = await f.database.source.query(
    'select id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
    [f.projectId, f.ids[1]],
  );
  await request(f.server)
    .post(`${f.prefix}/tasks/${task.id}/reportee`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .send({
      membershipId: memberships[0].id,
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  await request(f.server)
    .get(`${f.prefix}/change-requests/${id}`)
    .auth(f.tokens[1]!, { type: 'bearer' })
    .expect(404);
  const list = await request(f.server)
    .get(`${f.prefix}/change-requests?taskId=${task.id}&limit=1`)
    .auth(f.tokens[1]!, { type: 'bearer' })
    .expect(200);
  expect(list.body).toEqual({ items: [], hasMore: false });
});

it('exposes immutable command explanations only to current request participants in activity', async () => {
  const required = await create();
  await command(required, 2, 'REQUIRE_WORK', 1).expect(201);
  await command(required, 2, 'ESCALATE', 2).expect(201);
  const proposed = await create();
  await command(proposed, 2, 'ESCALATE', 1).expect(201);
  await command(proposed, 1, 'PROPOSE_RESOLUTION', 2).expect(201);
  const history = await request(f.server)
    .get(`${f.prefix}/activity?limit=100`)
    .auth(f.tokens[2]!, { type: 'bearer' })
    .expect(200);
  expect(history.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        resourceId: required,
        eventType: 'CHANGE_REQUEST_REQUIRE_WORK',
        reason: 'REQUIRE_WORK explanation',
      }),
      expect.objectContaining({
        resourceId: required,
        eventType: 'CHANGE_REQUEST_ESCALATE',
        reason: 'ESCALATE explanation',
      }),
      expect.objectContaining({
        resourceId: proposed,
        eventType: 'CHANGE_REQUEST_PROPOSE_RESOLUTION',
        reason: 'PROPOSE_RESOLUTION explanation',
      }),
    ]),
  );
  const unvisited = await request(f.server)
    .get(`${f.prefix}/activity?limit=100`)
    .auth(f.tokens[0]!, { type: 'bearer' })
    .expect(200);
  expect(unvisited.body).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ resourceId: required })]),
  );
  expect(unvisited.body).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ resourceId: proposed })]),
  );
  const requester = await request(f.server)
    .get(`${f.prefix}/activity?limit=100`)
    .auth(f.tokens[3]!, { type: 'bearer' })
    .expect(200);
  expect(requester.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        resourceId: proposed,
        reason: 'PROPOSE_RESOLUTION explanation',
      }),
    ]),
  );
});
