// Explicit first-deployment command. Never imported by application startup/CI.
// Secret values remain in ignored files and SSH stdin, never tool output.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import dotenv from 'dotenv';
import { readEnvironment } from '../dist/configuration/environment.js';
import { databaseOptions } from '../dist/database/data-source.js';

const image = process.argv[2];
if (!/^archkalinga-v14:[a-f0-9]{40}$/.test(image ?? ''))
  throw new Error('COMMIT_TAG_REQUIRED');
const existing = dotenv.parse(
  readFileSync(new URL('../.env', import.meta.url)),
);
const providers = {};
for (const name of [
  'S3_BUCKET',
  'S3_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'RESEND_API_KEY',
  'EMAIL_FROM',
]) {
  if (!existing[name]?.trim()) throw new Error(`MISSING_${name}`);
  providers[name] = existing[name];
}
for (const name of ['S3_ENDPOINT', 'AWS_SESSION_TOKEN'])
  if (existing[name]?.trim()) providers[name] = existing[name];

const values = {
  APP_IMAGE: image,
  NODE_ENV: 'production',
  HOST: '0.0.0.0',
  PORT: '7014',
  POSTGRES_HOST: 'db',
  POSTGRES_PORT: '5432',
  POSTGRES_USER: 'archkalinga',
  POSTGRES_DB: 'archkalinga_v14',
  POSTGRES_PASSWORD: randomBytes(32).toString('hex'),
  POSTGRES_POOL_SIZE: '5',
  POSTGRES_SSL: 'false',
  DATABASE_URL: '',
  DATABASE_PUBLIC_URL: '',
  REDIS_URL: 'redis://redis:6379/0',
  SECRET_KEY: randomBytes(48).toString('hex'),
  JWT_ISSUER: 'archkalinga-v1.4',
  JWT_AUDIENCE: 'archkalinga-client',
  WEB_ORIGIN: 'https://www.archkalinga.com',
  WEB_ORIGINS: 'https://archkalinga.com,https://www.archkalinga.com',
  TRUSTED_PROXY_ADDRESSES: '172.30.14.2',
  EMAIL_PROVIDER: 'resend',
  AWS_EC2_METADATA_DISABLED: 'true',
  PLATFORM_ADMIN_USER_IDS: '',
  STORAGE_CLEANUP_DIRECTORY: '/app/.data/storage-cleanup',
  TASK_SUBMISSION_MAX_CHECKLISTS: '100',
  TASK_SUBMISSION_MAX_FILES: '5',
  TASK_SUBMISSION_MAX_FILE_BYTES: '5242880',
  TASK_SUBMISSION_MAX_JSON_BYTES: '2097152',
  ...providers,
};
readEnvironment(values);
databaseOptions(values);
for (const [name, value] of Object.entries(values))
  if (/[\r\n\0$]/.test(value) || /^["'#]/.test(value) || value !== value.trim())
    throw new Error(`UNSUPPORTED_ENV_VALUE_${name}`);
const content = Object.entries(values)
  .map(([name, value]) => `${name}=${value}\n`)
  .join('');
writeFileSync(new URL('../.env.deploy', import.meta.url), content, {
  mode: 0o600,
  flag: 'wx',
});
const result = spawnSync(
  'ssh',
  [
    '-i',
    join(homedir(), '.ssh/todo-lab-hetzner'),
    '-o',
    'BatchMode=yes',
    '-o',
    'IdentitiesOnly=yes',
    '-o',
    'StrictHostKeyChecking=yes',
    'deploy@2.29.149.114',
    'set -eu; umask 077; test -d /opt/archkalinga-v14; test ! -e /opt/archkalinga-v14/.env.deploy; cat > /opt/archkalinga-v14/.env.deploy; chmod 600 /opt/archkalinga-v14/.env.deploy',
  ],
  { input: content, encoding: 'utf8' },
);
if (result.status !== 0) throw new Error('SECURE_ENV_TRANSFER_FAILED');
console.log(
  'Production environment validated and installed locally and on the VPS with mode 0600. No secret values logged.',
);
