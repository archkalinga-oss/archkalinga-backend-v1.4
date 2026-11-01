import 'reflect-metadata';
import 'dotenv/config';
import { Worker } from 'bullmq';
import { Database } from './database/database.js';
import { Storage } from './common/storage/storage.js';
import {
  BackgroundJobQueue,
  backgroundJobQueueName,
  redisConnection,
} from './common/background-jobs/background-job-queue.js';
import { createEmailAdapter } from './common/background-jobs/email.js';
import { processBackgroundJob } from './common/background-jobs/process-background-job.js';
import { enqueueDueBackgroundJobs } from './common/background-jobs/enqueue-background-jobs.js';
import {
  backgroundJobRedis,
  recordBackgroundWorkerHeartbeat,
} from './common/background-jobs/background-worker-heartbeat.js';

const heartbeatRedis = backgroundJobRedis();

const database = new Database();

await database.onModuleInit();

const queue = new BackgroundJobQueue();

const email = createEmailAdapter();

const storage = new Storage();

const worker = new Worker(
  backgroundJobQueueName,
  async (job) => {
    const value: unknown = job.data;
    if (
      !value ||
      typeof value !== 'object' ||
      !('eventId' in value) ||
      typeof value.eventId !== 'string'
    )
      throw new Error('INVALID_DELIVERY_JOB');
    try {
      await processBackgroundJob(database, value.eventId, email, storage);
    } catch {
      throw new Error('DELIVERY_FAILED');
    }
  },
  { connection: redisConnection(true), concurrency: 4 },
);

worker.on('error', () => {
  console.warn('DELIVERY_WORKER_UNAVAILABLE');
});

let pending: Promise<unknown> | undefined;

const interval = setInterval(() => {
  if (pending) return;
  pending = Promise.all([
    enqueueDueBackgroundJobs(database, queue),
    recordBackgroundWorkerHeartbeat(heartbeatRedis),
  ])
    .catch(() => {
      console.warn('OUTBOX_PUBLISH_FAILED');
    })
    .finally(() => {
      pending = undefined;
    });
}, 1000);

let closing: Promise<void> | undefined;

function close(): Promise<void> {
  return (closing ??= (async () => {
    clearInterval(interval);
    await pending;
    await worker.close();
    await queue.close();
    heartbeatRedis.disconnect();
    await database.onModuleDestroy();
  })());
}

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void close().catch(() => {
      process.exitCode = 1;
    });
  });

try {
  await worker.waitUntilReady();
  console.info('WORKER_READY');
} catch {
  await close();
  process.exitCode = 1;
}
