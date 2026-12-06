// Owned local Testcontainers stack; never reads the production environments.
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { openSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { GenericContainer, Wait } from 'testcontainers';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import {
  S3Client,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

const directory = fileURLToPath(
  new URL('../.data/workflow-testing/', import.meta.url),
);
await mkdir(directory, { recursive: true, mode: 0o700 });
await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once('error', () => reject(new Error('WORKFLOW_PORT_IN_USE')));
  listener.listen(17014, '127.0.0.1', () => listener.close(resolve));
});
const containers = [];
const children = [];
let closing;
async function close(exitCode = 0) {
  return (closing ??= (async () => {
    for (const child of children) child.kill('SIGTERM');
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await Promise.allSettled(
      containers.reverse().map((container) => container.stop()),
    );
    process.exit(exitCode);
  })());
}
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => void close());
async function start(container) {
  const running = await container.withStartupTimeout(120000).start();
  containers.push(running);
  return running;
}
function child(command, environment, name) {
  const output = openSync(directory + name + '.log', 'w', 0o600);
  const running = spawn(process.execPath, [command], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, ...environment },
    stdio: ['ignore', output, output],
  });
  children.push(running);
  running.once('exit', (code) => {
    if (!closing) console.error(`${name.toUpperCase()}_EXITED:${code}`);
  });
  return running;
}
try {
  const database = await start(
    new PostgreSqlContainer('postgres:18-alpine').withDatabase(
      'archkalinga_v14_workflow_' + randomBytes(4).toString('hex'),
    ),
  );
  const redis = await start(
    new GenericContainer('redis:8-alpine')
      .withExposedPorts(6379)
      .withWaitStrategy(Wait.forListeningPorts()),
  );
  const storagePassword = randomBytes(16).toString('hex');
  const storage = await start(
    new GenericContainer('minio/minio:latest')
      .withEnvironment({
        MINIO_ROOT_USER: 'workflow-local',
        MINIO_ROOT_PASSWORD: storagePassword,
      })
      .withCommand(['server', '/data'])
      .withExposedPorts(9000)
      .withWaitStrategy(Wait.forHttp('/minio/health/ready', 9000)),
  );
  const environment = {
    DOTENV_CONFIG_PATH: '/dev/null',
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: '17014',
    SERVER_PORT: '17014',
    DATABASE_URL: database.getConnectionUri(),
    DATABASE_PUBLIC_URL: '',
    POSTGRES_HOST: database.getHost(),
    POSTGRES_PORT: String(database.getMappedPort(5432)),
    POSTGRES_USER: database.getUsername(),
    POSTGRES_PASSWORD: database.getPassword(),
    POSTGRES_DB: database.getDatabase(),
    POSTGRES_POOL_SIZE: '10',
    POSTGRES_SSL: 'false',
    SECRET_KEY: randomBytes(32).toString('hex'),
    JWT_ISSUER: 'archkalinga-workflow-testing',
    JWT_AUDIENCE: 'archkalinga-client',
    REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}/0`,
    WEB_ORIGIN: 'http://localhost:3000',
    WEB_ORIGINS:
      'http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001',
    TRUSTED_PROXY_ADDRESSES: '',
    EMAIL_PROVIDER: 'test',
    EMAIL_FROM: 'workflow@example.test',
    RESEND_API_KEY: '',
    S3_BUCKET: 'workflow-browser-testing',
    S3_REGION: 'us-east-1',
    S3_ENDPOINT: `http://${storage.getHost()}:${storage.getMappedPort(9000)}`,
    AWS_ACCESS_KEY_ID: 'workflow-local',
    AWS_SECRET_ACCESS_KEY: storagePassword,
    AWS_SESSION_TOKEN: '',
    AWS_PROFILE: '',
    AWS_EC2_METADATA_DISABLED: 'true',
    PLATFORM_ADMIN_USER_IDS: '',
    STORAGE_CLEANUP_DIRECTORY: directory + 'storage-cleanup',
  };
  Object.assign(process.env, environment);
  const { createDataSource } = await import('../dist/database/data-source.js');
  const source = createDataSource();
  await source.initialize();
  try {
    await source.runMigrations({ transaction: 'all' });
  } finally {
    await source.destroy();
  }
  const client = new S3Client({
    region: environment.S3_REGION,
    endpoint: environment.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: environment.AWS_ACCESS_KEY_ID,
      secretAccessKey: storagePassword,
    },
  });
  await client.send(new CreateBucketCommand({ Bucket: environment.S3_BUCKET }));
  await client.send(
    new PutObjectCommand({
      Bucket: environment.S3_BUCKET,
      Key: 'startup-probe',
      Body: 'local-only',
      IfNoneMatch: '*',
    }),
  );
  const object = await client.send(
    new GetObjectCommand({
      Bucket: environment.S3_BUCKET,
      Key: 'startup-probe',
    }),
  );
  if ((await object.Body.transformToString()) !== 'local-only')
    throw new Error('LOCAL_STORAGE_PROBE_FAILED');
  await client.send(
    new DeleteObjectCommand({
      Bucket: environment.S3_BUCKET,
      Key: 'startup-probe',
    }),
  );
  client.destroy();
  await writeFile(
    directory + 'runtime.json',
    JSON.stringify({
      purpose: 'archkalinga-workflow-testcontainers',
      runnerPid: process.pid,
      databaseContainerId: database.getId(),
      redisContainerId: redis.getId(),
      storageContainerId: storage.getId(),
      environment,
    }),
    { mode: 0o600 },
  );
  const api = child('ops/workflow-api.mjs', environment, 'api');
  child('dist/worker.js', environment, 'worker');
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (api.exitCode !== null) throw new Error('LOCAL_WORKFLOW_API_EXITED');
    try {
      ready = (await fetch('http://127.0.0.1:17014/health/ready')).ok;
    } catch {
      /* Wait only for this owned listener. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error('LOCAL_WORKFLOW_API_NOT_READY');
  console.log(
    JSON.stringify({
      ready: true,
      api: 'http://localhost:17014',
      swagger: 'http://localhost:17014/api/docs',
      frontend: 'http://localhost:3000',
      storage: 'disposable MinIO',
      email: 'test outbox; no real email',
      verificationCommand:
        'node ops/workflow-verification-code.mjs EMAIL [verify-email|reset-password|login-otp]',
      productionTouched: false,
    }),
  );
  setInterval(() => {}, 60000);
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'LOCAL_WORKFLOW_START_FAILED',
  );
  await close(1);
}
