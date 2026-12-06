// Local-only fixture entry point; intentionally absent from the production image.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const path = new URL('../.data/workflow-testing/runtime.json', import.meta.url);
const runtime = JSON.parse(await readFile(path, 'utf8'));
assert.equal(runtime.purpose, 'archkalinga-workflow-testcontainers');
assert(
  process.env.DATABASE_URL === runtime.environment.DATABASE_URL,
  'OWNED_WORKFLOW_ENV_REQUIRED',
);
assert(
  process.env.EMAIL_PROVIDER === 'test' &&
    process.env.DOTENV_CONFIG_PATH === '/dev/null',
  'TEST_ADAPTERS_REQUIRED',
);
const database = JSON.parse(
  execFileSync('docker', ['inspect', runtime.databaseContainerId], {
    encoding: 'utf8',
  }),
)[0];
assert.equal(database.Config.Labels['org.testcontainers'], 'true');
assert.equal(database.State.Running, true);
const target = new URL(process.env.DATABASE_URL);
assert(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
assert(
  database.NetworkSettings.Ports['5432/tcp'].some(
    (binding) => binding.HostPort === target.port,
  ),
);
const { createApplication } = await import('../dist/main.js');
const { LoginThrottleGuard } =
  await import('../dist/users/guards/login-throttle.guard.js');
const application = await createApplication();
const guard = application.get(LoginThrottleGuard);
const originalCheck = guard.check.bind(guard);
guard.check = (key, now, policy) =>
  originalCheck(key, now, policy ?? { limit: 120, windowSeconds: 60 });
runtime.apiPid = process.pid;
await writeFile(path, JSON.stringify(runtime), { mode: 0o600 });
await application.listen(17014, '127.0.0.1');
console.log(
  'LOCAL_WORKFLOW_API_READY shared IP budget 120/min; explicit route budgets unchanged.',
);
