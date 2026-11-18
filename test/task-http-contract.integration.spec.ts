import { startHttpTestApplication } from './support/start-http-test-application.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { signToken } from '../src/users/services/token-crypto.js';
import { isolatedDatabase } from './support/isolated-database.js';
import {
  assertSourceResponse,
  objectBody,
  stringField,
} from './support/source-response-schema.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

let token: string;

const user = randomUUID(),
  session = randomUUID();

beforeAll(async () => {
  database = await isolatedDatabase();
  process.env.DATABASE_URL = database.container.getConnectionUri();
  process.env.SECRET_KEY = 'isolated-task-http-test-signing-secret-at-least32';
  process.env.NODE_ENV = 'test';
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    typeof imported !== 'object' ||
    imported === null ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('BUILD_REQUIRED');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await startHttpTestApplication(app);
  await database.source.query(
    'insert into users(id,email,display_name,password_hash,email_verified_at) values($1,$2,$3,$4,now())',
    [user, `${user}@example.test`, 'HTTP task owner', 'unused'],
  );
  await database.source.query(
    "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),$3,now()+interval '1 hour')",
    [session, user, randomUUID()],
  );
  token = await signToken(
    { sub: user, sid: session, kind: 'access', generation: 0 },
    {
      jwtSecret: process.env.SECRET_KEY!,
      jwtIssuer: 'archkalinga-v1.4',
      jwtAudience: 'archkalinga-client',
    },
  );
});

afterAll(async () => {
  await app?.close();
  await database?.close();
});

it('preserves source response contracts across compiled HTTP create, read, submission, review, reopen and history', async () => {
  const workspace = await request(app.getHttpServer())
    .post('/workspaces')
    .auth(token, { type: 'bearer' })
    .send({ name: 'HTTP workspace' })
    .expect(201);
  const workspaceId = stringField(workspace.body, 'id');
  const project = await request(app.getHttpServer())
    .post(`/workspaces/${workspaceId}/projects`)
    .auth(token, { type: 'bearer' })
    .send({ name: 'HTTP project', timezone: 'UTC' })
    .expect(201);
  const projectId = stringField(project.body, 'id');
  const prefix = `/projects/${projectId}`;
  const membership = await database.source.query(
    'select id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
    [projectId, user],
  );
  const input = {
    task: {
      title: 'API task',
      assigneeMembershipIds: [stringField(membership[0], 'id')],
    },
    checklists: [{ localId: 'review', title: 'Review work', description: '' }],
    idempotencyKey: randomUUID(),
  };
  const created = await request(app.getHttpServer())
    .post(`${prefix}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(input)
    .expect(201);
  assertSourceResponse('WorkController_detail', created.body.current);
  const taskId = stringField(created.body.current, 'id');
  await request(app.getHttpServer())
    .post(`${prefix}/tasks/${taskId}/assignment-decision`)
    .auth(token, { type: 'bearer' })
    .send({
      decision: 'ACCEPT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  const entries = objectBody(created.body.current).checklist;
  if (!Array.isArray(entries) || !entries.length)
    throw new Error('MISSING_CHECKLIST');
  const entryId = stringField(entries[0], 'id');
  const comment = await request(app.getHttpServer())
    .post(`${prefix}/tasks/${taskId}/comments`)
    .auth(token, { type: 'bearer' })
    .send({ body: 'Review discussion', idempotencyKey: randomUUID() })
    .expect(201);
  assertSourceResponse('CollaborationController_comment', comment.body);
  const commentId = stringField(comment.body, 'id');
  expect(comment.body).not.toHaveProperty('pkid');
  const comments = await request(app.getHttpServer())
    .get(`${prefix}/tasks/${taskId}/comments?limit=10`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('CollaborationController_comments', comments.body);
  const editedComment = await request(app.getHttpServer())
    .patch(`${prefix}/tasks/${taskId}/comments/${commentId}`)
    .auth(token, { type: 'bearer' })
    .send({ body: 'Updated discussion', expectedRevision: 1 })
    .expect(200);
  assertSourceResponse('CollaborationController_edit', editedComment.body);
  for (const kind of ['tree', 'board']) {
    const view = await request(app.getHttpServer())
      .get(`${prefix}/views/${kind}?limit=10`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    assertSourceResponse('CollaborationController_view', view.body);
  }
  const defined = await request(app.getHttpServer())
    .post(`${prefix}/tasks/${taskId}/documents`)
    .auth(token, { type: 'bearer' })
    .send({
      kind: 'DELIVERABLE',
      checklistItemId: entryId,
      name: 'Required design',
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  assertSourceResponse('DocumentsController_define', defined.body);
  const documentId = stringField(defined.body, 'id');
  const definedRevisionId = stringField(defined.body, 'currentRevisionId');
  const documents = await request(app.getHttpServer())
    .get(`${prefix}/tasks/${taskId}/documents?limit=1&sortBy=name`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('DocumentsController_list', documents.body);
  const replay = await request(app.getHttpServer())
    .post(`${prefix}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(input)
    .expect(201);
  assertSourceResponse('WorkController_detail', replay.body.current);
  expect(stringField(replay.body.current, 'id')).toBe(taskId);
  const detail = await request(app.getHttpServer())
    .get(`${prefix}/tasks/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('WorkController_detail', detail.body);
  const list = await request(app.getHttpServer())
    .get(`${prefix}/tasks?limit=1&stage=TODO`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('WorkController_list', list.body);
  const workflow = `${prefix}/checklist/${entryId}/commands`;
  const submitInput = {
    action: 'SUBMIT',
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  };
  const submitted = await request(app.getHttpServer())
    .post(workflow)
    .auth(token, { type: 'bearer' })
    .send(submitInput)
    .expect(201);
  assertSourceResponse('WorkController_workflow', submitted.body);
  const submitReplay = await request(app.getHttpServer())
    .post(workflow)
    .auth(token, { type: 'bearer' })
    .send(submitInput)
    .expect(201);
  assertSourceResponse('WorkController_workflow', submitReplay.body);
  expect(objectBody(submitReplay.body).replayed).toBe(true);
  const accepted = await request(app.getHttpServer())
    .post(workflow)
    .auth(token, { type: 'bearer' })
    .send({
      action: 'ACCEPT',
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  assertSourceResponse('WorkController_workflow', accepted.body);
  for (const note of [undefined, '', '   ']) {
    await request(app.getHttpServer())
      .post(workflow)
      .auth(token, { type: 'bearer' })
      .send({
        action: 'REOPEN',
        expectedRevision: 3,
        idempotencyKey: randomUUID(),
        note,
      })
      .expect(400);
  }
  const reopened = await request(app.getHttpServer())
    .post(workflow)
    .auth(token, { type: 'bearer' })
    .send({
      action: 'REOPEN',
      note: 'Additional ceiling inspection required',
      expectedRevision: 3,
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  assertSourceResponse('WorkController_workflow', reopened.body);
  const reopenEvents = await database.source.query(
    "select metadata from audit_events where event_type='CHECKLIST_REOPENED' and resource_id=$1",
    [workflow.split('/').at(-2)],
  );
  expect(reopenEvents).toMatchObject([
    { metadata: { reason: 'Additional ceiling inspection required' } },
  ]);
  const activity = await request(app.getHttpServer())
    .get(`${prefix}/activity`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  expect(activity.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        eventType: 'CHECKLIST_REOPENED',
        reason: 'Additional ceiling inspection required',
      }),
    ]),
  );
  const revisedDocument = await request(app.getHttpServer())
    .patch(`${prefix}/documents/${documentId}`)
    .auth(token, { type: 'bearer' })
    .send({ name: 'Revised design', expectedRevision: 1 })
    .expect(200);
  assertSourceResponse('DocumentsController_revise', revisedDocument.body);
  const documentHistory = await request(app.getHttpServer())
    .get(`${prefix}/documents/${documentId}?limit=1`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('DocumentsController_history', documentHistory.body);
  const history = await request(app.getHttpServer())
    .get(`${prefix}/checklist/${entryId}/history?limit=1`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('ChecklistController_history', history.body);
  const firstAttempt = objectBody((history.body as unknown[])[0]);
  const evidence = firstAttempt.evidence;
  if (!Array.isArray(evidence)) throw new Error('MISSING_HISTORY_EVIDENCE');
  expect(objectBody(evidence[0]).definitionRevisionId).toBe(definedRevisionId);
  const changeRequest = await request(app.getHttpServer())
    .post(`${prefix}/change-requests/tasks/${taskId}`)
    .auth(token, { type: 'bearer' })
    .send({
      title: 'Review change',
      reason: 'Required adjustment',
      impactType: 'SCOPE',
      proposedChanges: 'Revise design',
      checklistItemId: entryId,
      documentIds: [documentId],
      idempotencyKey: randomUUID(),
    })
    .expect(201);
  assertSourceResponse('ChangeRequestsController_create', changeRequest.body);
  const requestId = stringField(changeRequest.body, 'requestId');
  const requestPath = `${prefix}/change-requests/${requestId}`;
  const requestDetail = await request(app.getHttpServer())
    .get(requestPath)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('ChangeRequestsController_read', requestDetail.body);
  const requestList = await request(app.getHttpServer())
    .get(`${prefix}/change-requests?limit=1`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('ChangeRequestsController_list', requestList.body);
  for (const [index, step] of [
    { action: 'ASSIGN_REVIEWER', reviewerUserId: user },
    { action: 'REVIEW', decision: 'APPROVED' },
    { action: 'RESOLVE', decision: 'APPROVED' },
  ].entries()) {
    const changed = await request(app.getHttpServer())
      .post(`${requestPath}/commands`)
      .auth(token, { type: 'bearer' })
      .send({
        ...step,
        expectedRevision: index + 1,
        idempotencyKey: randomUUID(),
        reason: 'HTTP review',
      })
      .expect(201);
    assertSourceResponse('ChangeRequestsController_command', changed.body);
  }
  expect(history.body).toHaveLength(1);
  expect(objectBody((history.body as unknown[])[0]).outcome).toBe('ACCEPTED');
  const current = await request(app.getHttpServer())
    .get(`${prefix}/tasks/${taskId}`)
    .auth(token, { type: 'bearer' })
    .expect(200);
  assertSourceResponse('WorkController_detail', current.body);
  expect(objectBody(current.body).percent).toBe(0);
});
