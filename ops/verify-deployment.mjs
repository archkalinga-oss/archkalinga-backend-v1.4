// Only Testcontainers-created resources; never reads .env or .env.deploy.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  startDeploymentProxy,
  verifyProxyThrottling,
} from './verify-proxy.mjs';
import { GenericContainer, Network, Wait } from 'testcontainers';
import { PostgreSqlContainer } from '@testcontainers/postgresql';

const image = process.env.DEPLOYMENT_TEST_IMAGE;
assert.match(image ?? '', /^archkalinga-v14:[a-zA-Z0-9._-]+$/);
const containers = [];
const network = await new Network().start();

async function start(container) {
  const running = await container.withStartupTimeout(120000).start();
  containers.push(running);
  return running;
}

try {
  const database = await start(
    new PostgreSqlContainer('postgres:18-alpine')
      .withDatabase('archkalinga_v14')
      .withUsername('archkalinga')
      .withPassword(randomBytes(24).toString('hex'))
      .withNetwork(network)
      .withNetworkAliases('db'),
  );
  const redis = await start(
    new GenericContainer('redis:8-alpine')
      .withExposedPorts(6379)
      .withNetwork(network)
      .withNetworkAliases('redis')
      .withCommand(['redis-server', '--maxmemory-policy', 'noeviction'])
      .withWaitStrategy(Wait.forListeningPorts()),
  );
  const proxy = await startDeploymentProxy(network, start);
  const environment = {
    NODE_ENV: 'production',
    HOST: '0.0.0.0',
    PORT: '7014',
    TRUSTED_PROXY_ADDRESSES: proxy.getIpAddress(network.getName()),
    POSTGRES_HOST: 'db',
    POSTGRES_PORT: '5432',
    POSTGRES_USER: database.getUsername(),
    POSTGRES_PASSWORD: database.getPassword(),
    POSTGRES_DB: database.getDatabase(),
    POSTGRES_POOL_SIZE: '5',
    REDIS_URL: 'redis://redis:6379/0',
    SECRET_KEY: randomBytes(32).toString('hex'),
    WEB_ORIGIN: 'https://app.example.test',
    EMAIL_PROVIDER: 'test',
    S3_BUCKET: 'disposable-deployment-test',
    S3_REGION: 'us-east-1',
    S3_ENDPOINT: 'http://127.0.0.1:9',
    AWS_ACCESS_KEY_ID: 'isolated-tests',
    AWS_SECRET_ACCESS_KEY: 'isolated-tests',
    AWS_EC2_METADATA_DISABLED: 'true',
  };
  const application = () =>
    new GenericContainer(image)
      .withNetwork(network)
      .withEnvironment(environment);

  await start(
    application()
      .withCommand(['node', 'dist/database/migrate.js'])
      .withWaitStrategy(Wait.forOneShotStartup()),
  );
  const tables = await database.exec([
    'psql',
    '-U',
    'archkalinga',
    '-d',
    'archkalinga_v14',
    '-Atc',
    "select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name<>'typeorm_migrations'",
  ]);
  assert.equal(tables.exitCode, 0);
  assert.equal(tables.output.trim(), '41');
  const emptyCheck = await database.exec([
    'psql',
    '-U',
    'archkalinga',
    '-d',
    'archkalinga_v14',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    await readFile(
      new URL('./verify-empty-database.sql', import.meta.url),
      'utf8',
    ),
  ]);
  assert.equal(emptyCheck.exitCode, 0, emptyCheck.output);

  const api = await start(
    application()
      .withNetworkAliases('api')
      .withExposedPorts(7014)
      .withCommand(['node', '--max-old-space-size=256', 'dist/main.js'])
      .withWaitStrategy(Wait.forHttp('/health/ready', 7014)),
  );
  const identity = await api.exec([
    'node',
    '-e',
    "if(process.getuid()===0)process.exit(1);require('fs').accessSync('/app/.data/storage-cleanup',require('fs').constants.W_OK)",
  ]);
  assert.equal(
    identity.exitCode,
    0,
    'non-root runtime needs writable cleanup storage',
  );
  const worker = await start(
    application()
      .withCommand(['node', '--max-old-space-size=128', 'dist/worker.js'])
      .withHealthCheck({
        test: ['CMD', 'node', 'ops/check-worker.mjs'],
        interval: 1000,
        timeout: 5000,
        retries: 10,
        startPeriod: 1000,
      })
      .withWaitStrategy(Wait.forHealthCheck()),
  );
  const url = `http://${proxy.getHost()}:${proxy.getMappedPort(80)}`;
  const request = (path) =>
    fetch(`${url}${path}`, { signal: AbortSignal.timeout(5000) });
  assert.equal((await request('/health/live')).status, 200);
  assert.equal((await request('/api/docs/')).status, 200);
  assert.equal((await request('/notifications/events')).status, 401);
  assert.equal((await api.exec(['node', 'ops/check-worker.mjs'])).exitCode, 0);
  await verifyProxyThrottling(image, network, start);

  await worker.stop();
  await redis.exec([
    'redis-cli',
    'set',
    'archkalinga:v14:delivery:heartbeat',
    '1970-01-01T00:00:00.000Z',
  ]);
  assert.equal((await api.exec(['node', 'ops/check-worker.mjs'])).exitCode, 1);
  await redis.stop();
  assert.equal((await api.exec(['node', 'ops/check-worker.mjs'])).exitCode, 1);
  assert.equal(
    (await request('/health/ready')).status,
    200,
    'API readiness checks PostgreSQL only',
  );
  await database.stop();
  assert.equal((await request('/health/ready')).status, 503);
  console.log(
    'Deployment image: migrations, 41 tables, non-root storage, proxy throttling/spoof rejection, worker and dependency failures passed.',
  );
} finally {
  const results = await Promise.allSettled(
    containers.reverse().map((container) => container.stop()),
  );
  await network.stop();
  if (results.some((result) => result.status === 'rejected')) {
    console.error(
      'Inspect disposable Testcontainers cleanup; one stop failed.',
    );
    process.exitCode = 1;
  }
}
