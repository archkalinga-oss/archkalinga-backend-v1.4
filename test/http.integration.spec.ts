import { startHttpTestApplication } from './support/start-http-test-application.js';
import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { signToken } from '../src/users/services/token-crypto.js';
import { isolatedDatabase } from './support/isolated-database.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

beforeAll(async () => {
  database = await isolatedDatabase();
  process.env.DATABASE_URL = database.container.getConnectionUri();
  process.env.SECRET_KEY = 'isolated-http-test-signing-secret-at-least32';
  process.env.NODE_ENV = 'test';
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Compile the application before HTTP tests');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await startHttpTestApplication(app);
});

afterAll(async () => {
  await app?.close();
  await database?.close();
});

it('boots every module and exposes live and database readiness', async () => {
  await request(app.getHttpServer())
    .get('/health/live')
    .expect(200, { status: 'ok' });
  await request(app.getHttpServer())
    .get('/health/ready')
    .expect(200, { status: 'ready' });
});

it('rejects malformed and unknown signup fields through real class-validator wiring', async () => {
  const response = await request(app.getHttpServer())
    .post('/identity/accounts/signup')
    .send({
      email: 'invalid',
      password: 'short',
      displayName: '',
      unexpected: true,
    })
    .expect(400);
  expect(response.body.error.code).toBe('VALIDATION_FAILED');
  expect(
    await database.source.query('select id from users_uuid_rows'),
  ).toHaveLength(0);
});

it('rejects unknown reset emails without creating an account or delivery', async () => {
  const email = `${randomUUID()}@example.test`;
  const response = await request(app.getHttpServer())
    .post('/identity/accounts/forgot-password')
    .send({ email })
    .expect(404);
  expect(response.body.error.code).toBe('EMAIL_NOT_FOUND');
  expect(typeof response.body.error.requestId).toBe('string');
  expect(
    await database.source.query('select id from users where email=$1', [email]),
  ).toHaveLength(0);
  expect(
    await database.source.query(
      "select id from event_deliveries where payload->>'to'=$1",
      [email],
    ),
  ).toHaveLength(0);
});

it('protects module endpoints with actual session authorization', async () => {
  for (const path of [
    '/workspaces',
    '/projects/00000000-0000-4000-8000-000000000000',
    '/notifications',
    '/notifications/summary',
    '/identity/sessions',
  ]) {
    const response = await request(app.getHttpServer()).get(path).expect(401);
    expect(response.body.error.code).toBeTruthy();
  }
});

it('allows preflight mutation methods for the configured frontend origin', async () => {
  const response = await request(app.getHttpServer())
    .options('/notifications/00000000-0000-4000-8000-000000000000')
    .set('Origin', 'http://localhost:3000')
    .set('Access-Control-Request-Method', 'PATCH')
    .expect(204);
  expect(response.headers['access-control-allow-methods']).toContain('PATCH');
  expect(response.headers['access-control-allow-credentials']).toBe('true');
});

it('validates protected UUIDs, pagination bounds and body actions before writing', async () => {
  const user = randomUUID(),
    session = randomUUID();
  await database.source.query(
    'insert into users(id,email,display_name,password_hash,email_verified_at) values($1,$2,$3,$4,now())',
    [user, `${user}@example.test`, 'HTTP fixture', 'unused'],
  );
  await database.source.query(
    "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),'fixture',now()+interval '1 hour')",
    [session, user],
  );
  const token = await signToken(
    { sub: user, sid: session, kind: 'access', generation: 0 },
    {
      jwtSecret: process.env.SECRET_KEY!,
      jwtIssuer: 'archkalinga-v1.4',
      jwtAudience: 'archkalinga-client',
    },
  );
  await request(app.getHttpServer())
    .get('/workspaces/not-a-uuid')
    .auth(token, { type: 'bearer' })
    .expect(400);
  await request(app.getHttpServer())
    .get('/notifications?limit=101')
    .auth(token, { type: 'bearer' })
    .expect(400);
  await request(app.getHttpServer())
    .patch(`/notifications/${randomUUID()}`)
    .auth(token, { type: 'bearer' })
    .send({ action: 'DELETE' })
    .expect(400);
  await request(app.getHttpServer())
    .get('/notifications?limit=1')
    .auth(token, { type: 'bearer' })
    .expect(200, { items: [], nextOffset: null, nextCursor: null });
  await database.source.query(
    'update user_sessions set revoked_at=now() where id=$1',
    [session],
  );
  await request(app.getHttpServer())
    .get('/notifications')
    .auth(token, { type: 'bearer' })
    .expect(401);
});
