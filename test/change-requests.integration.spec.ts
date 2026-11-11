import { addChangeRequestMessage } from '../src/change-requests/services/request-messages.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import { createChangeRequest } from '../src/change-requests/services/create-change-request.js';
import { applyChangeRequestAction } from '../src/change-requests/services/apply-change-request-action.js';
import {
  getChangeRequest,
  listChangeRequests,
  listChangeRequestMessages,
} from '../src/change-requests/queries/change-request-queries.js';
import {
  CreateChangeRequestDto,
  ChangeRequestActionDto,
  ChangeRequestListDto,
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
    checklistItemId: entry,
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

it('keeps specialists within assigned authority and preserves prior round decisions without executing work', async () => {
  const { requestId } = await create();
  await expect(
    run((manager) => getChangeRequest(manager, project, requestId, specialist)),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('ASSIGN_REVIEWER', 1, { reviewerUserId: specialist }),
    ),
  );
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      specialist,
      action('REVIEW', 2, { decision: 'APPROVED' }),
    ),
  );
  await expect(
    run((manager) =>
      applyChangeRequestAction(
        manager,
        project,
        requestId,
        specialist,
        action('RESOLVE', 3, { decision: 'APPROVED' }),
      ),
    ),
  ).rejects.toMatchObject({ code: 'REQUEST_REPORTEE_REQUIRED' });
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('RESOLVE', 3, { decision: 'RETURNED_FOR_REVISION' }),
    ),
  );
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('SUBMIT_REVISION', 4, { proposedChanges: 'Revised scope' }),
    ),
  );
  const history = await run((manager) =>
    getChangeRequest(manager, project, requestId, user),
  );
  expect(history.reviewRound).toBe(2);
  expect(history.reviews.map((review) => review.decision)).toEqual([
    'APPROVED',
    null,
  ]);
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('RESOLVE', 5, { decision: 'APPROVED' }),
    ),
  );
  const entries: unknown = await database.source.query(
    'select effective_stage from checklists_uuid_rows where id=$1',
    [entry],
  );
  expect(entries).toEqual([{ effective_stage: 'TODO' }]);
  expect(
    await database.source.query(
      'select id from checklist_submissions_uuid_rows',
    ),
  ).toHaveLength(0);
});

it('serializes concurrent final decisions and authorizes before replay, with root escalation rolling back', async () => {
  const { requestId } = await create();
  const root = action('ESCALATE', 1);
  await expect(
    run((manager) =>
      applyChangeRequestAction(manager, project, requestId, user, root),
    ),
  ).rejects.toMatchObject({ code: 'ROOT_REQUEST_CANNOT_ESCALATE' });
  expect(
    (
      await run((manager) =>
        getChangeRequest(manager, project, requestId, user),
      )
    ).revision,
  ).toBe(1);
  const decisions = [
    action('RESOLVE', 1, { decision: 'APPROVED' }),
    action('RESOLVE', 1, { decision: 'REJECTED' }),
  ];
  const results = await Promise.allSettled(
    decisions.map((input) =>
      run((manager) =>
        applyChangeRequestAction(manager, project, requestId, user, input),
      ),
    ),
  );
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(results.filter((result) => result.status === 'rejected')).toHaveLength(
    1,
  );
  const winner =
    decisions[results.findIndex((result) => result.status === 'fulfilled')]!;
  await expect(
    run((manager) =>
      applyChangeRequestAction(manager, project, requestId, user, winner),
    ),
  ).resolves.toBeDefined();
  await database.source.query(
    'update project_memberships set active=false where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
    [project, user],
  );
  await expect(
    run((manager) =>
      applyChangeRequestAction(manager, project, requestId, user, winner),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('locks copied reviewer identities before the project to avoid offboarding deadlocks', async () => {
  await database.source.query(
    'update project_memberships set active=true where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
    [project, user],
  );
  const { requestId } = await create();
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('ASSIGN_REVIEWER', 1, { reviewerUserId: specialist }),
    ),
  );
  await run((manager) =>
    applyChangeRequestAction(
      manager,
      project,
      requestId,
      user,
      action('RESOLVE', 2, { decision: 'APPROVED' }),
    ),
  );
  const { Database } = await import('../src/database/database.js');
  const { ChangeRequestsService } =
    await import('../src/change-requests/services/change-requests.service.js');
  const { lockIdentity } = await import('../src/database/locks.js');
  class TestDatabase extends Database {
    override readonly dataSource = database.source;
  }
  const service = new ChangeRequestsService(new TestDatabase());
  const offboarding = database.source.createQueryRunner();
  await offboarding.connect();
  await offboarding.startTransaction();
  await lockIdentity(offboarding.manager, specialist);
  const request = service.action(user, project, requestId, action('REOPEN', 3));
  const settled = request.then(
    (value) => ({ ok: true as const, value }),
    (error) => ({ ok: false as const, error }),
  );
  try {
    let waiting = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const rows = (await database.source.query(
        'select exists(select 1 from pg_locks where not granted) as waiting',
      )) as { waiting: boolean }[];
      if (rows[0]?.waiting) {
        waiting = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(waiting).toBe(true);
    await offboarding.manager.query("set local lock_timeout='500ms'");
    await lockProject(offboarding.manager, project);
    await offboarding.commitTransaction();
  } finally {
    if (offboarding.isTransactionActive)
      await offboarding.rollbackTransaction();
    await offboarding.release();
  }
  const outcome = await settled;
  if (!outcome.ok) throw outcome.error;
  expect(
    (
      await run((manager) =>
        getChangeRequest(manager, project, requestId, user),
      )
    ).reviewRound,
  ).toBe(2);
});

it('selects UUID relations for paginated requests and batched message attachments without private fields', async () => {
  const request = await create();
  const first = await run((manager) =>
    addChangeRequestMessage(manager, project, request.requestId, user, {
      body: 'First relation message',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    }),
  );
  await run((manager) =>
    addChangeRequestMessage(
      manager,
      project,
      request.requestId,
      user,
      {
        body: 'Second relation message',
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
      },
      {
        storageKey: 'isolated/relation-message',
        fileName: 'note.txt',
        contentType: 'text/plain',
        byteSize: 4,
        sha256: 'fixture',
      },
    ),
  );
  const messages = await run((manager) =>
    listChangeRequestMessages(
      manager,
      project,
      request.requestId,
      user,
      new ChangeRequestListDto(),
    ),
  );
  expect(messages).toHaveLength(2);
  expect(messages[0]).toMatchObject({
    projectId: project,
    changeRequestId: request.requestId,
    authorUserId: user,
  });
  expect(messages.flatMap((message) => message.attachments)).toEqual([
    expect.objectContaining({
      fileName: 'note.txt',
      byteSize: 4,
      tombstonedAt: null,
    }),
  ]);
  const page = await run((manager) =>
    listChangeRequests(manager, project, user, new ChangeRequestListDto()),
  );
  expect(
    page.items.find((item) => item.id === request.requestId),
  ).toMatchObject({
    projectId: project,
    taskId: task,
    createdByUserId: user,
    escalatedToUserId: null,
    resolvedByUserId: null,
  });
  expect(first.replayed).toBe(false);
  expect(JSON.stringify({ page, messages })).not.toMatch(
    /pkid|passwordHash|tokenHash|storageKey/,
  );
});
