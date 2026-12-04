import { deliverInbox } from '../src/notifications/deliver-inbox.js';
import { executeBackgroundJob } from '../src/common/background-jobs/execute-background-job.js';
import { TestEmailAdapter } from '../src/common/background-jobs/email.js';
import type { PendingBackgroundJob } from '../src/common/background-jobs/interfaces/pending-background-job.js';
import { addChangeRequestMessage } from '../src/change-requests/services/request-messages.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import { createChangeRequest } from '../src/change-requests/services/create-change-request.js';
import { applyChangeRequestAction } from '../src/change-requests/services/apply-change-request-action.js';
import { getChangeRequest } from '../src/change-requests/queries/change-request-queries.js';
import {
  CreateChangeRequestDto,
  ChangeRequestActionDto,
} from '../src/change-requests/dtos/change-request.dto.js';
import { lockProject } from '../src/database/query.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

const user = randomUUID(),
  specialist = randomUUID(),
  outsider = randomUUID(),
  workspace = randomUUID(),
  project = randomUUID(),
  task = randomUUID(),
  entry = randomUUID();

const statuses = {
  TODO: randomUUID(),
  IN_PROGRESS: randomUUID(),
  IN_REVIEW: randomUUID(),
  DONE: randomUUID(),
};

const run = <T>(operation: (manager: EntityManager) => Promise<T>) =>
  database.source.transaction(async (manager) => {
    await lockProject(manager, project);
    return operation(manager);
  });

beforeAll(async () => {
  database = await isolatedDatabase();
  await database.source.transaction(async (manager) => {
    for (const id of [user, specialist, outsider])
      await manager.query(
        'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
        [id, `${id}@example.test`, 'Member', 'unused'],
      );
    await manager.query(
      'insert into workspaces(id,name,created_by_user_pkid) values($1,$2,(select pkid from users where id=$3))',
      [workspace, 'Documents', user],
    );
    const wr = randomUUID(),
      pr = randomUUID();
    await manager.query(
      'insert into workspace_roles(id,workspace_pkid,name) values($1,(select pkid from workspaces where id=$2),$3)',
      [wr, workspace, 'Member'],
    );
    for (const person of [user, specialist])
      await manager.query(
        'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) values((select pkid from workspaces where id=$1),(select pkid from users where id=$2),(select pkid from workspace_roles where id=$3))',
        [workspace, person, wr],
      );
    await manager.query(
      'insert into projects(id,workspace_pkid,name,created_by_user_pkid) values($1,(select pkid from workspaces where id=$2),$3,(select pkid from users where id=$4))',
      [project, workspace, 'Project', user],
    );
    await manager.query(
      'insert into project_roles(id,project_pkid,name) values($1,(select pkid from projects where id=$2),$3)',
      [pr, project, 'Member'],
    );
    for (const person of [user, specialist])
      await manager.query(
        'insert into project_memberships(project_pkid,user_pkid,role_pkid) values((select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from project_roles where id=$3))',
        [project, person, pr],
      );
    for (const [stage, id] of Object.entries(statuses))
      await manager.query(
        'insert into project_statuses(id,project_pkid,name,stage,canonical) values($1,(select pkid from projects where id=$2),$3,$3,true)',
        [id, project, stage],
      );
    await manager.query(
      'insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) values($1,(select pkid from projects where id=$2),(select pkid from users where id=$3),(select pkid from users where id=$3),$4)',
      [task, project, user, 'Task'],
    );
    await manager.query(
      `insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from users where id=$3),'ACCEPTED',now())`,
      [project, task, user],
    );
    await manager.query(
      "insert into checklists(id,project_pkid,task_pkid,title,status_pkid,effective_stage) values($1,(select pkid from projects where id=$2),(select pkid from tasks where id=$3),'Entry',(select pkid from project_statuses where id=$4),'TODO')",
      [entry, project, task, statuses.TODO],
    );
  });
});

afterAll(async () => {
  await database?.close();
});

const createInput = (key = randomUUID()) =>
  Object.assign(new CreateChangeRequestDto(), {
    title: 'Change',
    reason: 'Reason',
    impactType: 'SCOPE',
    proposedChanges: 'Adjust scope',
    idempotencyKey: key,
  });

const action = (
  name: ChangeRequestActionDto['action'],
  expectedRevision: number,
  extra: Partial<ChangeRequestActionDto> = {},
) =>
  Object.assign(new ChangeRequestActionDto(), {
    action: name,
    expectedRevision,
    idempotencyKey: randomUUID(),
    reason: 'Decision',
    ...extra,
  });

async function create() {
  return (await run((manager) =>
    createChangeRequest(manager, project, task, user, createInput()),
  )) as { requestId: string; revision: number };
}

it('rejects outsiders/invalid links atomically and deduplicates concurrent creates', async () => {
  await expect(
    run((manager) =>
      createChangeRequest(manager, project, task, outsider, createInput()),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await expect(
    run((manager) =>
      createChangeRequest(manager, project, task, user, {
        ...createInput(),
        documentIds: [randomUUID()],
      }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(
    await database.source.query('select id from change_requests_uuid_rows'),
  ).toHaveLength(0);
  const input = createInput();
  const results = await Promise.all([
    run((manager) => createChangeRequest(manager, project, task, user, input)),
    run((manager) => createChangeRequest(manager, project, task, user, input)),
  ]);
  expect(results[0]).toEqual(results[1]);
  expect(
    await database.source.query('select id from change_requests_uuid_rows'),
  ).toHaveLength(1);
  await expect(
    run((manager) =>
      createChangeRequest(manager, project, task, user, {
        ...input,
        title: 'Changed',
      }),
    ),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
});

it('allows only the responsible reportee to propose, then requires requester acceptance', async () => {
  const { requestId } = await create();
  await expect(
    run((m) => getChangeRequest(m, project, requestId, specialist)),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await run((m) =>
    applyChangeRequestAction(
      m,
      project,
      requestId,
      user,
      action('PROPOSE_RESOLUTION', 1),
    ),
  );
  const proposed = await run((m) =>
    getChangeRequest(m, project, requestId, user),
  );
  expect(proposed.status).toBe('RESOLUTION_PROPOSED');
  expect(proposed.currentLevel).toBe(-1);
  await run((m) =>
    applyChangeRequestAction(m, project, requestId, user, action('ACCEPT', 2)),
  );
  expect(
    (await run((m) => getChangeRequest(m, project, requestId, user))).status,
  ).toBe('RESOLVED');
  const rows = await database.source.query(
    'select effective_stage from checklists where id=$1',
    [entry],
  );
  expect(rows[0].effective_stage).toBe('TODO');
});

it('serializes conflicting decisions and commits history/results/delivery exactly once', async () => {
  const { requestId } = await create();
  const results = await Promise.allSettled([
    run((m) =>
      applyChangeRequestAction(
        m,
        project,
        requestId,
        user,
        action('PROPOSE_RESOLUTION', 1),
      ),
    ),
    run((m) =>
      applyChangeRequestAction(m, project, requestId, user, action('CLOSE', 1)),
    ),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  const events = await database.source.query(
    "select id from audit_events where resource_id=$1 and event_type in ('CHANGE_REQUEST_PROPOSE_RESOLUTION','CHANGE_REQUEST_CLOSE')",
    [requestId],
  );
  expect(events).toHaveLength(1);
  expect(
    await database.source.query('select id from event_deliveries where id=$1', [
      events[0].id,
    ]),
  ).toHaveLength(1);
});

it('comments preserve status, root escalation rolls back, and retries recheck membership', async () => {
  const { requestId } = await create();
  const input = action('CLOSE', 1);
  await expect(
    run((m) =>
      applyChangeRequestAction(
        m,
        project,
        requestId,
        user,
        action('ESCALATE', 1),
      ),
    ),
  ).rejects.toMatchObject({ code: 'REQUEST_ACTION_FORBIDDEN' });
  await run((m) =>
    addChangeRequestMessage(m, project, requestId, user, {
      body: 'Clarification',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    }),
  );
  expect(
    (await run((m) => getChangeRequest(m, project, requestId, user))).status,
  ).toBe('OPEN');
  await run((m) =>
    applyChangeRequestAction(m, project, requestId, user, input),
  );
  await run((m) =>
    applyChangeRequestAction(m, project, requestId, user, input),
  );
  await database.source.query(
    'update project_memberships set active=false where user_pkid=(select pkid from users where id=$1)',
    [user],
  );
  try {
    await expect(
      run((m) => applyChangeRequestAction(m, project, requestId, user, input)),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  } finally {
    await database.source.query(
      'update project_memberships set active=true where user_pkid=(select pkid from users where id=$1)',
      [user],
    );
  }
});

it('delivers creation and closure once, emails authorized recipients, and rolls back delivery failures', async () => {
  await database.source.query(
    `insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from users where id=$3),'ACCEPTED',now())`,
    [project, task, specialist],
  );
  const created = await run((m) =>
    createChangeRequest(m, project, task, specialist, createInput()),
  );
  const requestId = String(created.requestId);
  const deliver = async (type: string, recipient: string) => {
    const events: { id: string }[] = await database.source.query(
      'select id from audit_events where resource_id=$1 and event_type=$2',
      [requestId, type],
    );
    const eventId = events[0]!.id;
    await expect(
      run(async (m) => {
        await deliverInbox(m, eventId);
        throw new Error('rollback delivery');
      }),
    ).rejects.toThrow('rollback delivery');
    expect(
      await database.source.query(
        'select id from notifications where source_event_id=$1',
        [eventId],
      ),
    ).toHaveLength(0);
    await Promise.all([
      run((m) => deliverInbox(m, eventId)),
      run((m) => deliverInbox(m, eventId)),
    ]);
    const notifications: { id: string; user_id: string }[] =
      await database.source.query(
        'select id,user_id from notifications_uuid_rows where source_event_id=$1',
        [eventId],
      );
    expect(notifications).toEqual([
      { id: expect.any(String), user_id: recipient },
    ]);
    const jobs: PendingBackgroundJob[] = await database.source.query(
      'select * from event_deliveries where id=$1',
      [notifications[0]!.id],
    );
    expect(jobs).toHaveLength(1);
    const email = new TestEmailAdapter();
    const storage = {
      remove: async () => {
        throw new Error('Unexpected storage operation');
      },
    };
    await run((m) => executeBackgroundJob(m, jobs[0]!, email, storage));
    expect([...email.sent.values()]).toEqual([
      expect.objectContaining({
        to: `${recipient}@example.test`,
        subject: 'Change request update',
      }),
    ]);
    await database.source.query(
      'update project_memberships set active=false where user_pkid=(select pkid from users where id=$1)',
      [recipient],
    );
    try {
      const deniedEmail = new TestEmailAdapter();
      await run((m) => executeBackgroundJob(m, jobs[0]!, deniedEmail, storage));
      expect(deniedEmail.sent.size).toBe(0);
    } finally {
      await database.source.query(
        'update project_memberships set active=true where user_pkid=(select pkid from users where id=$1)',
        [recipient],
      );
    }
  };
  await deliver('CHANGE_REQUEST_CREATED', user);
  await run((m) =>
    applyChangeRequestAction(m, project, requestId, user, action('CLOSE', 1)),
  );
  await deliver('CHANGE_REQUEST_CLOSE', specialist);
});

it('refuses rollback that would discard new workflow decisions and task links', async () => {
  await expect(
    database.source.undoLastMigration({ transaction: 'all' }),
  ).rejects.toThrow('CHANGE_REQUEST_ROUTING_ROLLBACK_REQUIRES_REVIEW');
  expect(
    await database.source.query(
      'select count(*)::int count from change_requests',
    ),
  ).toEqual([{ count: 5 }]);
});
