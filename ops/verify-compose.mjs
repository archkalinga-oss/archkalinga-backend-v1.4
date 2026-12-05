// Exercise the real Compose file only in a fresh Testcontainers-owned project.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DockerComposeEnvironment, Wait } from 'testcontainers';

const image = process.env.DEPLOYMENT_TEST_IMAGE;
assert.match(image ?? '', /^archkalinga-v14:[a-zA-Z0-9._-]+$/);
const directory = await mkdtemp(join(tmpdir(), 'archkalinga-compose-'));
const project = `testcontainers-archkalinga-${randomBytes(6).toString('hex')}`;
let environment;

try {
  await mkdir(join(directory, 'ops/nginx'), { recursive: true });
  await cp(
    new URL('../compose.yaml', import.meta.url),
    join(directory, 'compose.yaml'),
  );
  await cp(
    new URL('./nginx/default.conf', import.meta.url),
    join(directory, 'ops/nginx/default.conf'),
  );
  const example = await readFile(
    new URL('../.env.deploy.example', import.meta.url),
    'utf8',
  );
  await writeFile(
    join(directory, '.env.deploy'),
    example
      .replace('archkalinga-v14:replace-with-reviewed-commit', image)
      .replace(
        'replace-with-dedicated-random-password',
        randomBytes(24).toString('hex'),
      )
      .replace(
        'replace-with-a-new-random-signing-key-at-least-32-characters',
        randomBytes(32).toString('hex'),
      ),
    { mode: 0o600 },
  );
  await writeFile(
    join(directory, 'verify.yaml'),
    'services:\n  proxy:\n    ports: !override ["127.0.0.1::80"]\n',
  );
  const compose = () =>
    new DockerComposeEnvironment(directory, ['compose.yaml', 'verify.yaml'])
      .withProjectName(project)
      .withEnvironmentFile('.env.deploy')
      .withStartupTimeout(120000);

  environment = await compose().up(['db', 'redis']);
  environment = await compose()
    .withProfiles('maintenance')
    .withWaitStrategy('migrate-1', Wait.forOneShotStartup())
    .up(['migrate']);
  environment = await compose().up(['api', 'worker', 'proxy']);
  const api = environment.getContainer('api-1');
  const proxy = environment.getContainer('proxy-1');
  assert.equal(proxy.getIpAddress(`${project}_proxy`), '172.30.14.2');
  assert.equal(api.getIpAddress(`${project}_proxy`), '172.30.14.3');
  const runtime = await api.exec([
    'node',
    '--input-type=module',
    '-e',
    `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    assert.notEqual(process.getuid(),0);
    fs.writeFileSync('/app/.data/storage-cleanup/verification.json','{}');
    assert.throws(()=>fs.writeFileSync('/app/dist/verification','blocked'));
    assert.equal(process.env.TRUSTED_PROXY_ADDRESSES,'172.30.14.2');
  `,
  ]);
  assert.equal(runtime.exitCode, 0, runtime.output);
  assert.equal(
    (
      await environment
        .getContainer('worker-1')
        .exec(['node', 'ops/check-worker.mjs'])
    ).exitCode,
    0,
  );
  const response = await fetch(
    `http://${proxy.getHost()}:${proxy.getMappedPort(80)}/health/ready`,
    { signal: AbortSignal.timeout(5000) },
  );
  assert.equal(response.status, 200);
  await response.arrayBuffer();
  console.log(
    'Compose: explicit fresh migration, fixed proxy/API addresses, health, non-root read-only runtime and writable named cleanup volume passed.',
  );
} finally {
  try {
    // The randomized Testcontainers project is the only cleanup target.
    await environment?.down({ removeVolumes: true, timeout: 10 });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
