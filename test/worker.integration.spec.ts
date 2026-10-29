import 'reflect-metadata';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import {
  encryptDeliverySecret,
  hashToken,
} from '../src/users/security/token-crypto.js';
import { queryRows } from '../src/database/query.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let redis: StartedTestContainer;

let child: ChildProcessWithoutNullStreams | undefined;

let output = '';

const secret = 'isolated-worker-test-secret-at-least-32-characters';

async function until(check: () => Promise<boolean>, milliseconds = 10000) {
  const end = Date.now() + milliseconds;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Isolated worker condition timed out');
}

beforeAll(async () => {
  database = await isolatedDatabase();
  redis = await new GenericContainer('redis:8-alpine')
    .withExposedPorts(6379)
    .start();
});

afterAll(async () => {
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    try {
      await until(async () => child?.exitCode !== null, 10000);
    } catch {
      child.kill('SIGKILL');
    }
  }
  await redis?.stop();
  await database?.close();
});

it('boots compiled worker, publishes through isolated Redis, delivers once and shuts down gracefully', async () => {
  const userId = randomUUID(),
    eventId = randomUUID();
  await database.source.query(
    "insert into users(id,email,display_name,password_hash,verification_token_hash,verification_expires_at) values($1,$2,$3,$4,$5,now()+interval '10 minutes')",
    [
      userId,
      `${userId}@example.test`,
      'Worker fixture',
      'unused',
      hashToken('isolated-code'),
    ],
  );
  await database.source.query(
    "insert into event_deliveries(id,event_type,payload) values($1,'SECURITY_EMAIL',$2::jsonb)",
    [
      eventId,
      JSON.stringify({
        kind: 'EMAIL',
        to: `${userId}@example.test`,
        template: 'verify-email',
        encryptedToken: encryptDeliverySecret('isolated-code', secret),
        userId,
      }),
    ],
  );
  child = spawn(process.execPath, ['dist/worker.js'], {
    cwd: new URL('../', import.meta.url).pathname,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'test',
      EMAIL_PROVIDER: 'test',
      DATABASE_URL: database.container.getConnectionUri(),
      REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}/0`,
      SECRET_KEY: secret,
      S3_BUCKET: 'isolated-no-provider-calls',
      S3_REGION: 'us-east-1',
      S3_ENDPOINT: 'http://127.0.0.1:9',
      AWS_ACCESS_KEY_ID: 'isolated-worker',
      AWS_SECRET_ACCESS_KEY: 'isolated-worker',
      AWS_SESSION_TOKEN: 'isolated-worker',
      AWS_PROFILE: '',
      AWS_EC2_METADATA_DISABLED: 'true',
      RESEND_API_KEY: 'isolated-not-a-provider-key',
    },
    stdio: 'pipe',
  });
  child.stdout.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
  });
  await until(async () => output.includes('WORKER_READY'));
  await until(async () => {
    const rows = await queryRows<{ status: string }>(
      database.source.manager,
      'select status from event_deliveries where id=$1',
      [eventId],
    );
    return rows[0]?.status === 'DELIVERED';
  });
  const rows = await queryRows<{
    status: string;
    delivered_at: Date | null;
    published_at: Date | null;
  }>(
    database.source.manager,
    'select status,delivered_at,published_at from event_deliveries where id=$1',
    [eventId],
  );
  expect(rows[0]?.status).toBe('DELIVERED');
  expect(rows[0]?.delivered_at).not.toBeNull();
  expect(rows[0]?.published_at).not.toBeNull();
  child.kill('SIGTERM');
  await until(async () => child?.exitCode !== null);
  expect(child.exitCode).toBe(0);
});
