import { mockCompiledStorage } from './mock-compiled-storage.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { isolatedDatabase } from './isolated-database.js';
import { startHttpTestApplication } from './start-http-test-application.js';
import { signToken } from '../../src/users/services/token-crypto.js';
import { objectBody, stringField } from './source-response-schema.js';

export async function changeRequestHttpFixture() {
  const database = await isolatedDatabase();
  let app: INestApplication | undefined;
  const storage = await mockCompiledStorage();
  try {
    process.env.DATABASE_URL = database.container.getConnectionUri();
    process.env.SECRET_KEY = 'isolated-request-http-signing-key-at-least32';
    process.env.NODE_ENV = 'test';
    const target = '../../dist/main.js';
    const imported: unknown = await import(target);
    if (
      !imported ||
      typeof imported !== 'object' ||
      !('createApplication' in imported) ||
      typeof imported.createApplication !== 'function'
    )
      throw new Error('BUILD_REQUIRED');
    app = await (
      imported.createApplication as () => Promise<INestApplication>
    )();
    await startHttpTestApplication(app);
    const server = app.getHttpServer();
    const ids = Array.from({ length: 5 }, () => randomUUID());
    const tokens: string[] = [];
    for (const id of ids) {
      const session = randomUUID();
      await database.source.query(
        'insert into users(id,email,display_name,password_hash,email_verified_at) values($1,$2,$3,$4,now())',
        [id, `${id}@example.test`, 'Request participant', 'unused'],
      );
      await database.source.query(
        "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),$3,now()+interval '1 hour')",
        [session, id, randomUUID()],
      );
      tokens.push(
        await signToken(
          { sub: id, sid: session, kind: 'access', generation: 0 },
          {
            jwtSecret: process.env.SECRET_KEY,
            jwtIssuer: 'archkalinga-v1.4',
            jwtAudience: 'archkalinga-client',
          },
        ),
      );
    }
    const workspace = await request(server)
      .post('/workspaces')
      .auth(tokens[0]!, { type: 'bearer' })
      .send({ name: 'Request HTTP workspace' })
      .expect(201);
    const workspaceId = stringField(workspace.body, 'id');
    const project = await request(server)
      .post(`/workspaces/${workspaceId}/projects`)
      .auth(tokens[0]!, { type: 'bearer' })
      .send({ name: 'Request HTTP project', timezone: 'UTC' })
      .expect(201);
    const projectId = stringField(project.body, 'id');
    // Fixture memberships only. All task/request operations below exercise compiled HTTP.
    for (const id of ids.slice(1, 4)) {
      await database.source.query(
        `insert into workspace_members(workspace_pkid,user_pkid,role_pkid) select w.pkid,u.pkid,wm.role_pkid from workspaces w join workspace_members wm on wm.workspace_pkid=w.pkid join users owner on owner.pkid=wm.user_pkid and owner.id=$3 join users u on u.id=$2 where w.id=$1`,
        [workspaceId, id, ids[0]],
      );
      await database.source.query(
        `insert into project_memberships(project_pkid,user_pkid,role_pkid) select p.pkid,u.pkid,pm.role_pkid from projects p join project_memberships pm on pm.project_pkid=p.pkid join users owner on owner.pkid=pm.user_pkid and owner.id=$3 join users u on u.id=$2 where p.id=$1`,
        [projectId, id, ids[0]],
      );
    }
    const prefix = `/projects/${projectId}`;
    const createTask = async (
      actor: number,
      assignee: number,
      title: string,
      branchFrom?: { checklistItemId: string; expectedRevision: number },
      link?: { relatedChangeRequestId: string; requiredForResolution: boolean },
    ) => {
      const response = await request(server)
        .post(`${prefix}/task-submissions`)
        .auth(tokens[actor]!, { type: 'bearer' })
        .send({
          idempotencyKey: randomUUID(),
          task: { title, assigneeUserIds: [ids[assignee]] },
          checklists: [{ localId: 'work', title: 'Required work' }],
          ...(branchFrom ? { branchFrom } : {}),
          ...link,
        })
        .expect(201);
      const current = objectBody(response.body.current);
      const id = stringField(current, 'id');
      const checklist = current.checklist;
      if (!Array.isArray(checklist)) throw new Error('CHECKLIST_REQUIRED');
      const checklistId = stringField(checklist[0], 'id');
      await request(server)
        .post(`${prefix}/tasks/${id}/assignment-decision`)
        .auth(tokens[assignee]!, { type: 'bearer' })
        .send({
          decision: 'ACCEPT',
          expectedRevision: 1,
          idempotencyKey: randomUUID(),
        })
        .expect(201);
      return { id, checklistId };
    };
    const root = await createTask(0, 1, 'Root');
    const middle = await createTask(1, 2, 'Middle', {
      checklistItemId: root.checklistId,
      expectedRevision: 1,
    });
    const leaf = await createTask(2, 3, 'Leaf', {
      checklistItemId: middle.checklistId,
      expectedRevision: 1,
    });
    return {
      database,
      storage,
      app,
      server,
      ids,
      tokens,
      prefix,
      projectId,
      root,
      middle,
      leaf,
      createTask,
      close: async () => {
        await app?.close();
        storage.restore();
        await database.close();
      },
    };
  } catch (error) {
    await app?.close();
    storage.restore();
    await database.close();
    throw error;
  }
}
