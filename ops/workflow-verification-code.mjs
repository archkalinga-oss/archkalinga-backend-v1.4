// Retrieve only a synthetic local workflow account's test-outbox code.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const email = process.argv[2]?.trim().toLowerCase();
const template = process.argv[3] ?? 'verify-email';
assert(
  email && /^[^\s@]+@[^\s@]+\.test$/.test(email),
  'Only local synthetic .test accounts are supported',
);
assert(
  [
    'verify-email',
    'reset-password',
    'login-otp',
    'workspace-invitation',
    'project-invitation',
  ].includes(template),
);
const runtime = JSON.parse(
  await readFile(
    new URL('../.data/workflow-testing/runtime.json', import.meta.url),
    'utf8',
  ),
);
assert.equal(runtime.purpose, 'archkalinga-workflow-testcontainers');
const inspection = JSON.parse(
  execFileSync('docker', ['inspect', runtime.databaseContainerId], {
    encoding: 'utf8',
  }),
)[0];
assert.equal(inspection.Id, runtime.databaseContainerId);
assert.equal(inspection.Config.Labels['org.testcontainers'], 'true');
assert.equal(inspection.State.Running, true);
const url = new URL(runtime.environment.DATABASE_URL);
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert(
  inspection.NetworkSettings.Ports['5432/tcp'].some(
    (binding) => binding.HostPort === url.port,
  ),
);
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: '/dev/null',
  SECRET_KEY: runtime.environment.SECRET_KEY,
});
const { decryptDeliverySecret } =
  await import('../dist/users/services/token-crypto.js');
const client = new pg.Client({
  connectionString: runtime.environment.DATABASE_URL,
});
await client.connect();
try {
  const result = await client.query(
    "select payload from event_deliveries where event_type in ('SECURITY_EMAIL','EMAIL_WORKSPACE_INVITATION','EMAIL_PROJECT_INVITATION') and payload->>'to'=$1 and payload->>'template'=$2 order by created_at desc limit 1",
    [email, template],
  );
  assert.equal(
    result.rowCount,
    1,
    'No matching local outbox event; register/request the code through the normal UI first',
  );
  console.log(
    decryptDeliverySecret(
      result.rows[0].payload.encryptedToken,
      runtime.environment.SECRET_KEY,
    ),
  );
} finally {
  await client.end();
}
