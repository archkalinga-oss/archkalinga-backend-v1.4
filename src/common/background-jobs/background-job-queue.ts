import { Queue, type ConnectionOptions } from 'bullmq';

export const backgroundJobQueueName = 'archkalinga-v14-delivery';

export function redisConnection(worker = false): ConnectionOptions {
  const url = new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:6384/0');
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    db: Number(url.pathname.slice(1) || 0),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
    connectTimeout: 3000,
    maxRetriesPerRequest: worker ? null : 1,
    enableOfflineQueue: true,
  };
}

export class BackgroundJobQueue {
  private readonly queue = new Queue(backgroundJobQueueName, {
    connection: redisConnection(),
  });

  constructor() {
    this.queue.on('error', () => {
      /* Durable delivery state preserves retries. */
    });
  }

  async enqueue(eventId: string): Promise<void> {
    const existing = await this.queue.getJob(eventId);
    if (
      existing &&
      ((await existing.isCompleted()) || (await existing.isFailed()))
    )
      await existing.remove();
    await this.queue.add(
      'deliver',
      { eventId },
      {
        jobId: eventId,
        attempts: 8,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 1000 },
      },
    );
  }

  close(): Promise<void> {
    return this.queue.close();
  }
}
