import 'reflect-metadata';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { isolatedDatabase } from './support/isolated-database.js';
import { signToken } from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';
import { Database } from '../src/database/database.js';
import { Storage } from '../src/common/storage/storage.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let app: INestApplication;

let projectId: string;

let membershipId: string;

let token: string;

const objects = new Map<string, Buffer>();

beforeAll(async () => {
  isolated = await isolatedDatabase();
  process.env.DATABASE_URL = isolated.container.getConnectionUri();
  process.env.NODE_ENV = 'test';
  process.env.SECRET_KEY =
    'isolated-http-task-submission-secret-over-thirty-two';
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const userId = randomUUID();
  const sessionId = randomUUID();
  await isolated.source.manager.insert(User, {
    id: userId,
    email: 'task-submission-http@example.test',
    displayName: 'HTTP owner',
    passwordHash: 'unused',
  });
  await isolated.source.manager.insert(UserSession, {
    id: sessionId,
    user: await isolated.source.manager.findOneByOrFail(User, { id: userId }),
    refreshTokenHash: 'unused',
    expiresAt: new Date(Date.now() + 60000),
  });
  const workspace = await new WorkspacesService(db).create(userId, {
    name: 'HTTP task-submissions',
  });
  const project = await new ProjectsService(db).create(userId, workspace.id, {
    name: 'HTTP task-submission project',
    timezone: 'UTC',
  });
  projectId = project.id;
  membershipId = (
    await isolated.source.manager.findOneByOrFail(ProjectMembership, {
      project: { id: projectId },
      user: { id: userId },
    })
  ).id;
  token = await signToken(
    { sub: userId, sid: sessionId, kind: 'access', generation: 0 },
    readEnvironment(),
  );
  const storagePath = '../dist/common/storage/storage.js';
  const storageModule: unknown = await import(storagePath);
  if (
    !storageModule ||
    typeof storageModule !== 'object' ||
    !('Storage' in storageModule) ||
    typeof storageModule.Storage !== 'function'
  )
    throw new Error('Compile storage');
  const storageType = storageModule.Storage as typeof Storage;
  vi.spyOn(storageType.prototype, 'put').mockImplementation(
    async (key, bytes) => {
      objects.set(key, bytes);
    },
  );
  vi.spyOn(storageType.prototype, 'remove').mockImplementation(async (key) => {
    objects.delete(key);
  });
  const target = '../dist/main.js';
  const imported: unknown = await import(target);
  if (
    !imported ||
    typeof imported !== 'object' ||
    !('createApplication' in imported) ||
    typeof imported.createApplication !== 'function'
  )
    throw new Error('Compile application');
  app = await (imported.createApplication as () => Promise<INestApplication>)();
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await isolated?.close();
  vi.restoreAllMocks();
});

function payload() {
  return {
    idempotencyKey: randomUUID(),
    task: {
      title: 'HTTP TaskSubmission',
      assigneeMembershipIds: [membershipId],
    },
    checklists: [
      {
        localId: 'work',
        title: 'Executable work',
        deliverables: [{ name: 'Evidence' }],
      },
    ],
  };
}

it('accepts JSON, rejects nested writable derived state and validates actual multipart files', async () => {
  const json = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send(payload())
    .expect(201);
  expect(json.body).toHaveProperty('replayed', false);
  expect(json.body).toHaveProperty('receipt.runId');
  const invalid = payload();
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .send({ ...invalid, task: { ...invalid.task, status: 'DONE' } })
    .expect(400);
  const multipart = {
    ...payload(),
    starterDocuments: [{ mode: 'UPLOAD', name: 'Starter', fileKey: 'file' }],
  };
  const response = await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .field('payload', JSON.stringify(multipart))
    .attach('file', Buffer.from('private multipart bytes'), {
      filename: 'starter.txt',
      contentType: 'text/plain',
    })
    .expect(201);
  expect(response.body).toHaveProperty('replayed', false);
  expect(objects.size).toBe(1);
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/task-submissions`)
    .auth(token, { type: 'bearer' })
    .field('payload', JSON.stringify(multipart))
    .attach('unreferenced', Buffer.from('unused'), {
      filename: 'unused.txt',
      contentType: 'text/plain',
    })
    .expect(400);
  expect(objects.size).toBe(1);
});

it('rejects the removed simple creation route', async () => {
  await request(app.getHttpServer())
    .post(`/projects/${projectId}/tasks`)
    .auth(token, { type: 'bearer' })
    .send({ title: 'Removed path', idempotencyKey: randomUUID() })
    .expect(404);
});
