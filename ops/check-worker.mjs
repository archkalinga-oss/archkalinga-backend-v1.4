import { Redis } from 'ioredis';

const redis = new Redis(process.env.REDIS_URL, {
  connectTimeout: 2000,
  commandTimeout: 2000,
  maxRetriesPerRequest: 0,
  enableOfflineQueue: false,
  lazyConnect: true,
  retryStrategy: () => null,
});
redis.on('error', () => {});

try {
  await redis.connect();
  const heartbeat = await redis.get('archkalinga:v14:delivery:heartbeat');
  const age = Date.now() - Date.parse(heartbeat ?? '');
  if (!Number.isFinite(age) || age < -5000 || age > 30000)
    throw new Error('STALE_WORKER_HEARTBEAT');
} catch {
  console.error('WORKER_UNHEALTHY');
  process.exitCode = 1;
} finally {
  redis.disconnect();
}
