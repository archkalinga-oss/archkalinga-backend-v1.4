import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { NotificationsService } from '../src/notifications/services/notifications.service.js';
import { NotificationQueryDto } from '../src/notifications/dtos/notification-query.dto.js';
import { serializeOperationResponse } from '../src/common/serializers/serialize-response.js';
import type { ActorContext } from '../src/users/interfaces/actor-context.js';
import { lockIdentity } from '../src/database/locks.js';
import { queryRows } from '../src/database/query.js';
import { requireFound } from '../src/common/errors/domain-error.js';
import { lockNotificationActor } from '../src/notifications/queries/lock-notification-actor.js';
import { readNotificationVisibility } from '../src/notifications/queries/read-notification-visibility.js';
import type { DeliveryEvent } from '../src/notifications/interfaces/delivery-event.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let service: NotificationsService;

const actor: ActorContext = { userId: randomUUID(), sessionId: randomUUID() };

const outsider: ActorContext = {
  userId: randomUUID(),
  sessionId: randomUUID(),
};

const notificationId = randomUUID(),
  eventId = randomUUID();

let projectId: string;

beforeAll(async () => {
  database = await isolatedDatabase();
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: database.source });
  service = new NotificationsService(db);
  for (const account of [actor, outsider]) {
    await database.source.query(
      "insert into users(id,email,display_name,password_hash) values($1,$2,'Reader','private-password')",
      [account.userId, `${account.userId}@example.test`],
    );
    await database.source.query(
      "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),$3,now()+interval '1 hour')",
      [
        account.sessionId,
        account.userId,
        `private-session-${account.sessionId}`,
      ],
    );
  }
  const workspace = await new WorkspacesService(db).create(actor.userId, {
    name: 'Inbox relations',
  });
  const project = await new ProjectsService(db).create(
    actor.userId,
    workspace.id,
    { name: 'Inbox project', timezone: 'UTC' },
  );
  projectId = project.id;
  await database.source.query(
    "insert into audit_events(id,workspace_pkid,project_pkid,actor_user_pkid,event_type,resource_type,resource_id,visibility) values($1,(select pkid from workspaces where id=$2),(select pkid from projects where id=$3),(select pkid from users where id=$4),'TASK_UPDATED','PROJECT',$3,'PROJECT')",
    [eventId, workspace.id, projectId, actor.userId],
  );
  await database.source.query(
    "insert into notifications(id,user_pkid,source_event_id,kind,project_pkid,title) values($1,(select pkid from users where id=$2),$3,'TASK_UPDATED',(select pkid from projects where id=$4),'Scoped notification')",
    [notificationId, actor.userId, eventId, projectId],
  );
});

afterAll(async () => {
  await database?.close();
});

it('loads only selected relation identities and preserves UUID pagination output and null relations', async () => {
  const input = new NotificationQueryDto();
  input.limit = 1;
  const result = await service.list(actor, input);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    id: notificationId,
    userId: actor.userId,
    projectId,
    taskId: null,
    sourceEventId: eventId,
  });
  expect(result.nextCursor).toBe(notificationId);
  const output = serializeOperationResponse(
    'NotificationsController_list',
    result,
  );
  expect(output).toHaveProperty('items.0.taskId', null);
  expect(JSON.stringify(output)).not.toMatch(
    /pkid|password|refreshTokenHash|private-session/,
  );
  input.cursor = notificationId;
  expect((await service.list(actor, input)).items).toEqual([]);
});

it("authorizes mark through the user relation and rejects a different user's UUID", async () => {
  await expect(
    service.mark(outsider, notificationId, 'READ'),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(
    (await service.list(outsider, new NotificationQueryDto())).items,
  ).toEqual([]);
  await service.mark(actor, notificationId, 'READ');
  expect(
    (await service.list(actor, new NotificationQueryDto())).items[0]?.readAt,
  ).toBeInstanceOf(Date);
  await service.mark(actor, notificationId, 'DISMISS');
  expect((await service.list(actor, new NotificationQueryDto())).items).toEqual(
    [],
  );
});

it('bounds ordinary authorization by distinct tasks across summary pages and rechecks revoked access on the next read', async () => {
  for (let task = 0; task < 2; task++) {
    const taskId = randomUUID();
    await database.source.query(
      `insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title)
       select $1,p.pkid,u.pkid,u.pkid,'Inbox work' from projects p,users u where p.id=$2 and u.id=$3`,
      [taskId, projectId, actor.userId],
    );
    await database.source.query(
      `with events as (
       insert into audit_events(workspace_pkid,project_pkid,task_pkid,actor_user_pkid,event_type,resource_type,resource_id,visibility)
       select p.workspace_pkid,p.pkid,t.pkid,u.pkid,'CHECKLIST_ACCEPT','CHECKLIST',gen_random_uuid(),'PROJECT'
       from projects p,tasks t,users u,generate_series(1,120)
       where p.id=$1 and t.id=$2 and u.id=$3 returning id,project_pkid,task_pkid
      ) insert into notifications(user_pkid,source_event_id,kind,project_pkid,task_pkid,title)
       select u.pkid,e.id,'CHECKLIST_ACCEPT',e.project_pkid,e.task_pkid,'Reviewed work'
       from events e,users u where u.id=$3`,
      [projectId, taskId, actor.userId],
    );
  }
  const queries = vi.spyOn(database.source.logger, 'logQuery');
  const projectAccessQueries = () =>
    queries.mock.calls.filter(([sql]) => sql.includes('FOR SHARE OF')).length;
  try {
    expect(await service.summary(actor)).toEqual({ unreadCount: 240 });
    expect(projectAccessQueries()).toBe(2);
    queries.mockClear();
    const page = new NotificationQueryDto();
    page.limit = 100;
    expect((await service.list(actor, page)).items).toHaveLength(100);
    expect(projectAccessQueries()).toBeLessThanOrEqual(2);
    await database.source.transaction(async (manager) => {
      await lockNotificationActor(manager, actor);
      const [row] = await queryRows<DeliveryEvent>(
        manager,
        'select * from audit_events_uuid_rows where project_id=$1 and task_id is not null limit 1',
        [projectId],
      );
      const event = requireFound(row);
      const canRead = readNotificationVisibility(manager, actor.userId);
      expect(await canRead(event)).toBe(true);
      for (const [event_type, resource_type] of [
        ['TASK_ASSIGNMENT_REQUESTED', 'TASK_ASSIGNMENT'],
        ['PROJECT_INVITED', 'PROJECT_INVITE'],
        ['CHANGE_REQUEST_MESSAGE_ADDED', 'CHANGE_REQUEST_MESSAGE'],
      ])
        expect(
          await canRead({
            ...event,
            event_type: requireFound(event_type),
            resource_type: requireFound(resource_type),
            resource_id: randomUUID(),
          }),
        ).toBe(false);
      expect(
        await canRead({
          ...event,
          visibility: 'SECURITY',
          actor_user_id: outsider.userId,
        }),
      ).toBe(false);
    });
    await database.source.transaction(async (manager) => {
      await lockIdentity(manager, actor.userId);
      await manager.query(
        'update project_memberships set active=false where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
        [projectId, actor.userId],
      );
    });
    expect(await service.summary(actor)).toEqual({ unreadCount: 0 });
    expect((await service.list(actor, page)).items).toEqual([]);
    expect(await service.summary(outsider)).toEqual({ unreadCount: 0 });
  } finally {
    queries.mockRestore();
  }
});

it('waits for a concurrent identity-locked session revocation and rejects before returning cached visibility', async () => {
  const runner = database.source.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  let pending: Promise<unknown> | undefined;
  try {
    await lockIdentity(runner.manager, actor.userId);
    const [connection] = await queryRows<{ pid: number }>(
      runner.manager,
      'select pg_backend_pid() as pid',
    );
    const { pid } = requireFound(connection);
    pending = service.summary(actor).catch((error: unknown) => error);
    let blocked = false;
    const deadline = Date.now() + 5000;
    while (!blocked && Date.now() < deadline) {
      const [row] = await database.source.query<{ blocked: boolean }[]>(
        'select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) as blocked',
        [pid],
      );
      blocked = row?.blocked ?? false;
      if (!blocked) await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(blocked).toBe(true);
    await runner.query(
      'update user_sessions set revoked_at=now() where id=$1',
      [actor.sessionId],
    );
    await runner.commitTransaction();
    expect(await pending).toMatchObject({ code: 'SESSION_REVOKED' });
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
    await pending;
  }
});
