import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { isolatedDatabase } from './support/isolated-database.js';
import { startHttpTestApplication } from './support/start-http-test-application.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;
let app: INestApplication;
let createApplication: () => Promise<INestApplication>;

beforeAll(async () => {
  database = await isolatedDatabase();
  process.env.DATABASE_URL = database.container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  process.env.WEB_ORIGIN = 'https://www.archkalinga.com';
  process.env.WEB_ORIGINS =
    'https://archkalinga.com,https://www.archkalinga.com';
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Compile the application before proxy tests');
  createApplication =
    imported.createApplication as () => Promise<INestApplication>;
});

afterAll(async () => {
  await app?.close();
  await database?.close();
});

it('allows both exact frontend origins for CORS and CSRF while rejecting other origins', async () => {
  await start('');
  for (const origin of [
    'https://archkalinga.com',
    'https://www.archkalinga.com',
  ]) {
    const preflight = await request(app.getHttpServer())
      .options('/identity/sessions/bootstrap')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(origin);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');
    const bootstrap = await request(app.getHttpServer())
      .post('/identity/sessions/bootstrap')
      .set('Origin', origin)
      .expect(401);
    expect(bootstrap.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  }
  for (const origin of [
    'https://archkalinga.com.evil.test',
    'https://evil.test',
    'null',
  ]) {
    const preflight = await request(app.getHttpServer())
      .options('/identity/sessions/bootstrap')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    const bootstrap = await request(app.getHttpServer())
      .post('/identity/sessions/bootstrap')
      .set('Origin', origin)
      .expect(403);
    expect(bootstrap.body.error.code).toBe('CSRF_VALIDATION_FAILED');
  }
});

async function start(addresses: string): Promise<void> {
  await app?.close();
  process.env.TRUSTED_PROXY_ADDRESSES = addresses;
  app = await createApplication();
  await startHttpTestApplication(app);
}

function login(forwarded: string) {
  return request(app.getHttpServer())
    .post('/identity/sessions/login')
    .set('X-Forwarded-For', forwarded)
    .send({});
}

it('gives independent budgets to clients of an explicitly trusted proxy and ignores injected leftmost IPs', async () => {
  await start('127.0.0.1');
  for (let attempt = 0; attempt < 20; attempt++)
    await login(`192.0.2.${attempt + 1}, 198.51.100.10`).expect(400);
  const limited = await login('192.0.2.250, 198.51.100.10')
    .set('Origin', 'https://www.archkalinga.com')
    .expect(429);
  expect(limited.body.error.code).toBe('TOO_MANY_AUTH_REQUESTS');
  expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  expect(Number(limited.headers['retry-after'])).toBeLessThanOrEqual(60);
  expect(limited.headers['access-control-expose-headers']).toContain(
    'Retry-After',
  );
  await login('198.51.100.11').expect(400);
  expect(
    await database.source.query('select count(*)::int as count from users'),
  ).toEqual([{ count: 0 }]);
});

it.each(['', '127.0.0.2'])(
  'ignores changing forwarded headers when the actual peer is not trusted (%s)',
  async (addresses) => {
    await start(addresses);
    for (let attempt = 0; attempt < 20; attempt++)
      await login(`198.51.100.${attempt + 1}`).expect(400);
    await login('203.0.113.250').expect(429);
  },
);

it('normalizes IPv4-mapped proxy addresses and retains stricter route budgets', async () => {
  await start('::ffff:127.0.0.1');
  for (let attempt = 0; attempt < 3; attempt++)
    await request(app.getHttpServer())
      .post('/identity/accounts/resend-verification')
      .set('X-Forwarded-For', '198.51.100.20')
      .send({})
      .expect(400);
  await request(app.getHttpServer())
    .post('/identity/accounts/resend-verification')
    .set('X-Forwarded-For', '198.51.100.20')
    .send({})
    .expect(429);
  await login('198.51.100.20').expect(400);
});
