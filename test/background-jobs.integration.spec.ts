import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { isolatedDatabase } from './support/isolated-database.js';
import { processBackgroundJob } from '../src/common/background-jobs/process-background-job.js';
import {
  encryptDeliverySecret,
  hashToken,
} from '../src/users/services/token-crypto.js';
import { TestEmailAdapter } from '../src/common/background-jobs/email.js';
import { BackgroundJobFailure } from '../src/common/background-jobs/background-job-failure.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

const secret = 'disposable-test-signing-secret-at-least32';

beforeAll(async () => {
  process.env.SECRET_KEY = secret;
  process.env.NODE_ENV = 'test';
  database = await isolatedDatabase();
});

afterAll(async () => {
  await database?.close();
});

const storage = {
  remove: async () => {
    throw new Error('No storage calls expected');
  },
};

async function fixture(
  tokenCurrent = true,
): Promise<{ eventId: string; userId: string }> {
  const userId = randomUUID(),
    eventId = randomUUID();
  await database.source.query(
    "insert into users(id,email,display_name,password_hash,verification_token_hash,verification_expires_at) values($1,$2,$3,$4,$5,now()+interval '10 minutes')",
    [
      userId,
      `${userId}@example.test`,
      'Fixture',
      'fixture',
      hashToken(tokenCurrent ? 'code' : 'another-code'),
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
        encryptedToken: encryptDeliverySecret('code', secret),
        userId,
      }),
    ],
  );
  return { userId, eventId };
}

function db() {
  return {
    transaction: <T>(operation: (manager: EntityManager) => Promise<T>) =>
      database.source.transaction(operation),
  };
}

it('serializes concurrent duplicate security deliveries and remembers one successful outcome', async () => {
  const { eventId } = await fixture();
  const email = new TestEmailAdapter();
  let calls = 0;
  const counting = {
    send: async (...args: Parameters<typeof email.send>) => {
      calls++;
      await email.send(...args);
    },
  };
  await Promise.all([
    processBackgroundJob(db(), eventId, counting, storage),
    processBackgroundJob(db(), eventId, counting, storage),
  ]);
  expect(calls).toBe(1);
  expect(email.sent.size).toBe(1);
  expect(
    await database.source.query(
      'select status,attempts from event_deliveries where id=$1',
      [eventId],
    ),
  ).toEqual([{ status: 'DELIVERED', attempts: 1 }]);
});

it('suppresses obsolete verification credentials after a newer token is issued', async () => {
  const { eventId } = await fixture(false);
  const email = new TestEmailAdapter();
  await processBackgroundJob(db(), eventId, email, storage);
  expect(email.sent.size).toBe(0);
  expect(
    await database.source.query(
      'select status from event_deliveries where id=$1',
      [eventId],
    ),
  ).toEqual([{ status: 'DELIVERED' }]);
});

it('persists safe retry state when provider fails without leaking its error text', async () => {
  const { eventId } = await fixture();
  await processBackgroundJob(
    db(),
    eventId,
    {
      send: async () => {
        throw new Error('provider secret or SQL text must never persist');
      },
    },
    storage,
  );
  expect(
    await database.source.query(
      'select status,attempts,last_error from event_deliveries where id=$1',
      [eventId],
    ),
  ).toEqual([{ status: 'FAILED', attempts: 1, last_error: 'DELIVERY_FAILED' }]);
});

it('parks permanent provider failures and prevents further sends', async () => {
  const { eventId } = await fixture();
  let calls = 0;
  const email = {
    send: async () => {
      calls++;
      throw new BackgroundJobFailure('EMAIL_PROVIDER_REJECTED', true);
    },
  };
  await processBackgroundJob(db(), eventId, email, storage);
  await processBackgroundJob(db(), eventId, email, storage);
  expect(calls).toBe(1);
  expect(
    await database.source.query(
      'select status,last_error from event_deliveries where id=$1',
      [eventId],
    ),
  ).toEqual([{ status: 'PARKED', last_error: 'EMAIL_PROVIDER_REJECTED' }]);
});
