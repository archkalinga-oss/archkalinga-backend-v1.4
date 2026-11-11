import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { WorkspaceInvitationsService } from '../src/workspaces/services/invitations.service.js';
import { ProjectInvitationsService } from '../src/projects/services/invitations.service.js';
import { NotificationsService } from '../src/notifications/services/notifications.service.js';
import { NotificationQueryDto } from '../src/notifications/dtos/notification-query.dto.js';
import { saveAssignmentRequests } from '../src/tasks/services/updates/save-assignment-requests.js';
import { deliverInbox } from '../src/notifications/deliver-inbox.js';
import { recordActivityAndQueueDelivery } from '../src/activity/record-activity.js';
import { serializeOperationResponse } from '../src/common/serializers/serialize-response.js';
import type { ActorContext } from '../src/users/interfaces/actor-context.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let db: Database, notifications: NotificationsService;

let owner: ActorContext, workspaceId: string, projectId: string;

let workspaceRole: string, projectRole: string;

async function account(
  verified = true,
  email = `${randomUUID()}@example.test`,
): Promise<ActorContext> {
  const actor = { userId: randomUUID(), sessionId: randomUUID() };
  await isolated.source.query(
    `insert into users(id,email,display_name,password_hash,email_verified_at) values($1,$2,'Recipient','test-private-hash',case when $3 then now() end)`,
    [actor.userId, email, verified],
  );
  await isolated.source.query(
    `insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),$3,now()+interval '1 hour')`,
    [actor.sessionId, actor.userId, `test-session-${actor.sessionId}`],
  );
  return actor;
}

async function offer(recipient: ActorContext): Promise<string> {
  const taskId = randomUUID();
  await isolated.source.transaction(async (manager) => {
    await manager.query(
      `insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) values($1,(select pkid from projects where id=$2),(select pkid from users where id=$3),(select pkid from users where id=$3),'Offered task')`,
      [taskId, projectId, owner.userId],
    );
    await saveAssignmentRequests(manager, projectId, taskId, owner.userId, [
      recipient.userId,
    ]);
  });
  return taskId;
}

async function eventForTask(taskId: string): Promise<string> {
  const [event] = await isolated.source.query<{ id: string }[]>(
    `select id from audit_events_uuid_rows where task_id=$1 and event_type='TASK_ASSIGNMENT_REQUESTED' order by created_at desc,id desc limit 1`,
    [taskId],
  );
  if (!event) throw new Error('Missing offer event');
  return event.id;
}

async function inbox(actor: ActorContext) {
  return notifications.list(actor, new NotificationQueryDto());
}

async function invite(email: string) {
  const workspace = await new WorkspaceInvitationsService(db).create(
    owner.userId,
    workspaceId,
    { email, roleId: workspaceRole },
  );
  const project = await new ProjectInvitationsService(db).create(
    owner.userId,
    projectId,
    { email, roleId: projectRole },
  );
  return { workspace, project };
}

beforeAll(async () => {
  isolated = await isolatedDatabase();
  db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  notifications = new NotificationsService(db);
  owner = await account();
  workspaceId = (
    await new WorkspacesService(db).create(owner.userId, {
      name: 'Automatic inbox',
    })
  ).id;
  projectId = (
    await new ProjectsService(db).create(owner.userId, workspaceId, {
      name: 'Automatic inbox project',
      timezone: 'UTC',
    })
  ).id;
  const [wr] = await isolated.source.query<{ id: string }[]>(
    `select id from workspace_roles_uuid_rows where workspace_id=$1 and name<>'Owner' limit 1`,
    [workspaceId],
  );
  const [pr] = await isolated.source.query<{ id: string }[]>(
    `select id from project_roles_uuid_rows where project_id=$1 and name<>'Owner' limit 1`,
    [projectId],
  );
  if (!wr || !pr) throw new Error('Missing invitation roles');
  workspaceRole = wr.id;
  projectRole = pr.id;
});

afterAll(async () => {
  await isolated?.close();
});

it('creates a non-member recipient notification on inbox read without a worker and grants no membership or acceptance', async () => {
  const recipient = await account();
  const taskId = await offer(recipient);
  const result = await inbox(recipient);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    kind: 'TASK_ASSIGNMENT_REQUESTED',
    taskId,
    userId: recipient.userId,
  });
  const output = serializeOperationResponse(
    'NotificationsController_list',
    result,
  );
  expect(JSON.stringify(output)).not.toMatch(
    /pkid|password|private-hash|refresh_token/,
  );
  expect(
    await isolated.source.query(
      `select status,decided_at from task_assignees_uuid_rows where task_id=$1`,
      [taskId],
    ),
  ).toEqual([{ status: 'PENDING', decided_at: null }]);
  expect(
    await isolated.source.query(
      `select id from project_memberships_uuid_rows where user_id=$1`,
      [recipient.userId],
    ),
  ).toEqual([]);
  expect(
    await isolated.source.query(
      `select id from workspace_members_uuid_rows where user_id=$1`,
      [recipient.userId],
    ),
  ).toEqual([]);
});

it('repairs a delivered-but-missing job through summary and live reconciliation and deduplicates concurrent reads and worker delivery', async () => {
  const recipient = await account();
  const taskId = await offer(recipient),
    eventId = await eventForTask(taskId);
  await isolated.source.query(
    `update event_deliveries set status='DELIVERED',delivered_at=now() where id=$1`,
    [eventId],
  );
  expect(await notifications.summary(recipient)).toEqual({ unreadCount: 1 });
  const version = await notifications.reconcile(recipient);
  await Promise.all([
    inbox(recipient),
    notifications.summary(recipient),
    notifications.reconcile(recipient),
    isolated.source.transaction((manager) => deliverInbox(manager, eventId)),
  ]);
  expect((await inbox(recipient)).items).toHaveLength(1);
  expect(await notifications.reconcile(recipient)).toBe(version);
  const [row] = await isolated.source.query<{ count: string }[]>(
    `select count(*) from notifications_uuid_rows where user_id=$1`,
    [recipient.userId],
  );
  expect(row?.count).toBe('1');
});

it('live reconciliation alone materializes a new pending offer for an already signed-in user', async () => {
  const recipient = await account();
  const before = await notifications.reconcile(recipient);
  const taskId = await offer(recipient);
  expect(await notifications.reconcile(recipient)).not.toBe(before);
  expect(
    await isolated.source.query(
      `select kind from notifications_uuid_rows where user_id=$1 and task_id=$2`,
      [recipient.userId, taskId],
    ),
  ).toEqual([{ kind: 'TASK_ASSIGNMENT_REQUESTED' }]);
});

it('recovers workspace and project invitations after signup and verification even when delivery already ran', async () => {
  const email = `${randomUUID()}@example.test`;
  const invitations = await invite(email);
  const events = await isolated.source.query<{ id: string }[]>(
    `select id from audit_events_uuid_rows where resource_id=any($1::uuid[])`,
    [[invitations.workspace.id, invitations.project.id]],
  );
  for (const event of events)
    await isolated.source.transaction((manager) =>
      deliverInbox(manager, event.id),
    );
  const recipient = await account(false, email);
  expect((await inbox(recipient)).items).toEqual([]);
  await isolated.source.query(
    `update users set email_verified_at=now() where id=$1`,
    [recipient.userId],
  );
  await notifications.reconcile(recipient);
  expect((await inbox(recipient)).items.map((row) => row.kind).sort()).toEqual([
    'PROJECT_INVITED',
    'WORKSPACE_INVITED',
  ]);
  expect(await notifications.summary(recipient)).toEqual({ unreadCount: 2 });
});

it('preserves dismissed requests while a cancelled-and-reoffered assignment gets one fresh notification', async () => {
  const recipient = await account();
  const taskId = await offer(recipient);
  const first = (await inbox(recipient)).items[0];
  if (!first) throw new Error('Missing first offer');
  await notifications.mark(recipient, first.id, 'DISMISS');
  expect((await inbox(recipient)).items).toEqual([]);
  await isolated.source.transaction((manager) =>
    saveAssignmentRequests(manager, projectId, taskId, owner.userId, []),
  );
  await isolated.source.transaction((manager) =>
    saveAssignmentRequests(manager, projectId, taskId, owner.userId, [
      recipient.userId,
    ]),
  );
  const second = (await inbox(recipient)).items;
  expect(second).toHaveLength(1);
  expect(second[0]?.id).not.toBe(first.id);
  expect(second[0]?.sourceEventId).not.toBe(first.sourceEventId);
  expect(await notifications.summary(recipient)).toEqual({ unreadCount: 1 });
});

it('skips expired, revoked and mismatched invitations, cancelled offers and other recipients', async () => {
  const recipient = await account(),
    other = await account();
  const [user] = await isolated.source.query<{ email: string }[]>(
    `select email from users_uuid_rows where id=$1`,
    [recipient.userId],
  );
  if (!user) throw new Error('Missing recipient');
  const invitations = await invite(user.email);
  await isolated.source.query(
    `update workspace_invites set expires_at=now()-interval '1 hour' where id=$1`,
    [invitations.workspace.id],
  );
  await isolated.source.query(
    `update project_invites set status='REVOKED' where id=$1`,
    [invitations.project.id],
  );
  const taskId = await offer(recipient);
  await isolated.source.transaction((manager) =>
    saveAssignmentRequests(manager, projectId, taskId, owner.userId, []),
  );
  await offer(other);
  expect((await inbox(recipient)).items).toEqual([]);
  expect(await notifications.summary(recipient)).toEqual({ unreadCount: 0 });
  expect((await inbox(other)).items).toHaveLength(1);
  const mismatched = await invite(user.email);
  await isolated.source.query(
    `update workspace_invites set intended_user_pkid=(select pkid from users where id=$2) where id=$1`,
    [mismatched.workspace.id, other.userId],
  );
  await isolated.source.query(
    `update project_invites set intended_user_pkid=(select pkid from users where id=$2) where id=$1`,
    [mismatched.project.id, other.userId],
  );
  expect((await inbox(recipient)).items).toEqual([]);
});

it('rejects a revoked session before recovery can create a notification', async () => {
  const recipient = await account();
  await offer(recipient);
  await isolated.source.query(
    `update user_sessions set revoked_at=now() where id=$1`,
    [recipient.sessionId],
  );
  await expect(notifications.summary(recipient)).rejects.toMatchObject({
    code: 'SESSION_REVOKED',
  });
  expect(
    await isolated.source.query(
      `select id from notifications_uuid_rows where user_id=$1`,
      [recipient.userId],
    ),
  ).toEqual([]);
});

it('recovers more than one page of pending events', async () => {
  const recipient = await account();
  await isolated.source.transaction(async (manager) => {
    const tasks = await manager.query<{ id: string }[]>(
      `insert into tasks(project_pkid,reportee_user_pkid,created_by_user_pkid,title) select (select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from users where id=$2),'Pending offer '||value from generate_series(1,105) value returning id`,
      [projectId, owner.userId],
    );
    for (const task of tasks) {
      const [assignment] = await manager.query<{ id: string }[]>(
        `insert into task_assignees(project_pkid,task_pkid,user_pkid) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from users where id=$3)) returning id`,
        [projectId, task.id, recipient.userId],
      );
      if (!assignment) throw new Error('Missing assignment');
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: owner.userId,
        projectId,
        taskId: task.id,
        eventType: 'TASK_ASSIGNMENT_REQUESTED',
        resourceType: 'TASK_ASSIGNMENT',
        resourceId: assignment.id,
      });
    }
  });
  expect(await notifications.summary(recipient)).toEqual({ unreadCount: 105 });
});
