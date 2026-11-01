import { Redis } from 'ioredis';

export function backgroundJobRedis(): Redis {
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6384/0', {
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  redis.on('error', () => {
    /* Sanitized worker status is reported by caller. */
  });
  return redis;
}

export async function recordBackgroundWorkerHeartbeat(
  redis: Redis,
): Promise<void> {
  await redis.set(
    'archkalinga:v14:delivery:heartbeat',
    new Date().toISOString(),
    'EX',
    30,
  );
}
