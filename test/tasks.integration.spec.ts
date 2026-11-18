import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { lockProject, queryRows } from '../src/database/query.js';
import { ChecklistActionDto } from '../src/tasks/dtos/checklists/checklist-action.dto.js';
import type { ILegacyTaskCreationInput } from '../src/tasks/interfaces/legacy-task-creation-input.interface.js';
import { loadProjectProgress } from '../src/tasks/queries/tasks/calculate-project-progress.js';
import { applyChecklistAction } from '../src/tasks/services/checklists/apply-checklist-action.js';
import { writeSubmissionTask } from '../src/tasks/services/tasks/write-submission-task.js';
import { isolatedDatabase } from './support/isolated-database.js';

let db: Awaited<ReturnType<typeof isolatedDatabase>>;

const owner = randomUUID(),
  assignee = randomUUID(),
  outsider = randomUUID(),
  workspace = randomUUID(),
  project = randomUUID();

const statuses = {
  TODO: randomUUID(),
  IN_PROGRESS: randomUUID(),
  IN_REVIEW: randomUUID(),
  DONE: randomUUID(),
};

const run = <T>(operation: (manager: EntityManager) => Promise<T>) =>
  db.source.transaction(async (manager) => {
    await lockProject(manager, project);
    return operation(manager);
  });

beforeAll(async () => {
  db = await isolatedDatabase();
  await db.source.transaction(async (manager) => {
    for (const id of [owner, assignee, outsider])
      await manager.query(
        'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
        [id, `${id}@example.test`, 'Member', 'unused'],
      );
    await manager.query(
      'insert into workspaces(id,name,created_by_user_pkid) values($1,$2,(select pkid from users where id=$3))',
      [workspace, 'Work', owner],
    );
    const wr = randomUUID(),
      pr = randomUUID();
    await manager.query(
      'insert into workspace_roles(id,workspace_pkid,name) values($1,(select pkid from workspaces where id=$2),$3)',
      [wr, workspace, 'Member'],
    );
    await manager.query(
      'insert into projects(id,workspace_pkid,name,created_by_user_pkid) values($1,(select pkid from workspaces where id=$2),$3,(select pkid from users where id=$4))',
      [project, workspace, 'Project', owner],
    );
    await manager.query(
      `insert into project_roles(id,project_pkid,name,permissions) values($1,(select pkid from projects where id=$2),'Member','["tasks.create","tasks.read_all"]'::jsonb)`,
      [pr, project],
    );
    for (const user of [owner, assignee]) {
      await manager.query(
        'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) values((select pkid from workspaces where id=$1),(select pkid from users where id=$2),(select pkid from workspace_roles where id=$3))',
        [workspace, user, wr],
      );
      await manager.query(
        'insert into project_memberships(project_pkid,user_pkid,role_pkid) values((select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from project_roles where id=$3))',
        [project, user, pr],
      );
    }
    for (const [stage, id] of Object.entries(statuses))
      await manager.query(
        'insert into project_statuses(id,project_pkid,name,stage,canonical) values($1,(select pkid from projects where id=$2),$3,$3,true)',
        [id, project, stage],
      );
  });
});

afterAll(async () => {
  await db?.close();
});

/** Arrange acknowledged work for execution/review tests; never used by production creation. */
async function createTask(
  manager: EntityManager,
  projectId: string,
  actorId: string,
  input: ILegacyTaskCreationInput,
) {
  const result = await writeSubmissionTask(manager, projectId, actorId, input);
  await manager.query(
    "update task_assignees set status='ACCEPTED',decided_at=now() where task_pkid=(select pkid from tasks where id=$1) and status='PENDING'",
    [result.taskId],
  );
  return result;
}

function taskInput(key = randomUUID()): ILegacyTaskCreationInput {
  return Object.assign(
    { description: '' },
    {
      title: 'Task',
      assignedMembers: [{ userId: assignee }],
      checklist: [{ title: 'Entry', description: '' }],
      idempotencyKey: key,
    },
  );
}

function action(
  action: ChecklistActionDto['action'],
  revision: number,
  key = randomUUID(),
): ChecklistActionDto {
  return Object.assign(new ChecklistActionDto(), {
    action,
    expectedRevision: revision,
    idempotencyKey: key,
  });
}

it('rolls back invalid assignments and dependencies including audit, saved outcomes and schedule results', async () => {
  await expect(
    run((manager) =>
      createTask(
        manager,
        project,
        owner,
        Object.assign(taskInput(), {
          assignedMembers: [{ userId: randomUUID() }],
        }),
      ),
    ),
  ).rejects.toMatchObject({ code: 'ASSIGNEE_UNAVAILABLE' });
  await expect(
    run((manager) =>
      createTask(
        manager,
        project,
        owner,
        Object.assign(taskInput(), { dependencyIds: [randomUUID()] }),
      ),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  for (const table of [
    'tasks',
    'checklists',
    'saved_request_results',
    'audit_events',
    'event_deliveries',
    'task_schedule_calculation_runs',
  ])
    expect(
      await db.source.query(`select id from ${table}_uuid_rows`),
    ).toHaveLength(0);
});

it('deduplicates concurrent identical creates and rejects changed retry payloads', async () => {
  const input = taskInput();
  const results = await Promise.all([
    run((manager) => createTask(manager, project, owner, input)),
    run((manager) => createTask(manager, project, owner, input)),
  ]);
  expect(results[0]?.taskId).toBe(results[1]?.taskId);
  expect(results.map((result) => result.replayed).sort()).toEqual([
    false,
    true,
  ]);
  await expect(
    run((manager) =>
      createTask(manager, project, owner, { ...input, title: 'Changed' }),
    ),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
  expect(await db.source.query('select id from tasks_uuid_rows')).toHaveLength(
    1,
  );
});

it('serializes review decisions, preserves accepted evidence on reopening and lowers derived progress', async () => {
  const created = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const entry = (
    await db.source.query(
      'select id from checklists_uuid_rows where task_id=$1',
      [created.taskId],
    )
  )[0] as { id: string };
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        outsider,
        action('SUBMIT', 1),
      ),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        owner,
        action('SUBMIT', 1),
      ),
    ),
  ).rejects.toMatchObject({ code: 'CURRENT_ASSIGNEE_REQUIRED' });
  const submit = action('SUBMIT', 1);
  await run((manager) =>
    applyChecklistAction(manager, project, entry.id, assignee, submit),
  );
  const accepted = await Promise.allSettled([
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        owner,
        action('ACCEPT', 2),
      ),
    ),
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        owner,
        action('REJECT', 2),
      ),
    ),
  ]);
  expect(
    accepted.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  const rows = await queryRows<{ outcome: string }>(
    db.source.manager,
    'select outcome from checklist_submissions_uuid_rows where checklist_entry_id=$1',
    [entry.id],
  );
  if (rows[0]?.outcome === 'REJECTED') {
    await run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        assignee,
        action('SUBMIT', 3),
      ),
    );
    await run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        owner,
        action('ACCEPT', 4),
      ),
    );
  }
  const revision = rows[0]?.outcome === 'REJECTED' ? 5 : 3;
  expect(
    (await run((manager) => loadProjectProgress(manager, project))).tasks.get(
      created.taskId,
    )?.percent,
  ).toBe(100);
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        entry.id,
        assignee,
        action('REOPEN', revision),
      ),
    ),
  ).rejects.toMatchObject({ code: 'CURRENT_REPORTEE_REQUIRED' });
  const reopen = action('REOPEN', revision);
  await run((manager) =>
    applyChecklistAction(manager, project, entry.id, owner, reopen),
  );
  expect(
    (await run((manager) => loadProjectProgress(manager, project))).tasks.get(
      created.taskId,
    )?.percent,
  ).toBe(0);
  expect(
    await db.source.query(
      "select id from checklist_submissions_uuid_rows where checklist_entry_id=$1 and outcome='ACCEPTED'",
      [entry.id],
    ),
  ).toHaveLength(1);
  const replay = await run((manager) =>
    applyChecklistAction(manager, project, entry.id, owner, reopen),
  );
  expect(replay.replayed).toBe(true);
  await db.source.query(
    'update project_memberships set active=false where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
    [project, assignee],
  );
  await expect(
    run((manager) =>
      applyChecklistAction(manager, project, entry.id, assignee, submit),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('rolls back a dependency cycle and preserves the successful immutable run pointer', async () => {
  await db.source.query(
    'update project_memberships set active=true where project_pkid=(select pkid from projects where id=$1)',
    [project],
  );
  const first = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const second = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const { addDependency } =
    await import('../src/tasks/services/scheduling/schedule-inputs.js');
  const revision = async () =>
    (
      await queryRows<{
        schedule_input_revision: number;
        current_schedule_run_id: string;
      }>(
        db.source.manager,
        'select schedule_input_revision,current_schedule_run_id from projects_uuid_rows where id=$1',
        [project],
      )
    )[0]!;
  await run((manager) =>
    addDependency(manager, project, owner, 'task', {
      predecessorId: first.taskId,
      successorId: second.taskId,
      type: 'FS',
      lagDays: 0,
      expectedRevision: 0,
      idempotencyKey: randomUUID(),
    }),
  ).catch(async (error) => {
    if (error.code !== 'STALE_REVISION') throw error;
    const current = await revision();
    await run((manager) =>
      addDependency(manager, project, owner, 'task', {
        predecessorId: first.taskId,
        successorId: second.taskId,
        type: 'FS',
        lagDays: 0,
        expectedRevision: current.schedule_input_revision,
        idempotencyKey: randomUUID(),
      }),
    );
  });
  const before = await revision();
  await expect(
    run((manager) =>
      addDependency(manager, project, owner, 'task', {
        predecessorId: second.taskId,
        successorId: first.taskId,
        type: 'FS',
        lagDays: 0,
        expectedRevision: before.schedule_input_revision,
        idempotencyKey: randomUUID(),
      }),
    ),
  ).rejects.toBeTruthy();
  expect(await revision()).toEqual(before);
  expect(
    await db.source.query(
      'select id from task_dependencies_uuid_rows where successor_id=$1',
      [first.taskId],
    ),
  ).toHaveLength(0);
  expect(
    await db.source.query(
      'select id from task_dependencies_uuid_rows where successor_id=$1',
      [second.taskId],
    ),
  ).toHaveLength(1);
});

it('counts a branched checklist once and uses live reportee authority for descendant reopening', async () => {
  const { branchChecklistEntry } =
    await import('../src/tasks/services/tasks/branch-checklist-entry.js');
  const { reopenTask } =
    await import('../src/tasks/services/tasks/reopen-task.js');
  const parent = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const source = (
    await queryRows<{ id: string }>(
      db.source.manager,
      'select id from checklists_uuid_rows where task_id=$1',
      [parent.taskId],
    )
  )[0]!;
  const membership = (
    await queryRows<{ id: string }>(
      db.source.manager,
      'select id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
      [project, assignee],
    )
  )[0]!;
  const child = await run((manager) =>
    branchChecklistEntry(manager, project, source.id, assignee, {
      title: 'Independent child',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
      assigneeMembershipIds: [membership.id],
      checklist: [{ title: 'Executable child' }],
    }),
  );
  const childId =
    typeof child.childTaskId === 'string' ? child.childTaskId : '';
  await db.source.query(
    "update task_assignees set status='ACCEPTED',decided_at=now() where task_pkid=(select pkid from tasks where id=$1) and status='PENDING'",
    [childId],
  );
  const entry = (
    await queryRows<{ id: string }>(
      db.source.manager,
      'select id from checklists_uuid_rows where task_id=$1',
      [childId],
    )
  )[0]!;
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      entry.id,
      assignee,
      action('SUBMIT', 1),
    ),
  );
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      entry.id,
      assignee,
      action('ACCEPT', 2),
    ),
  );
  const progress = await run((manager) =>
    loadProjectProgress(manager, project),
  );
  expect(progress.tasks.get(childId)?.percent).toBe(100);
  expect(progress.tasks.get(parent.taskId)?.percent).toBe(100);
  await expect(
    run((manager) =>
      reopenTask(manager, project, parent.taskId, owner, {
        note: 'Inspect the branch work again',
        idempotencyKey: randomUUID(),
        items: [{ itemId: entry.id, expectedRevision: 3 }],
      }),
    ),
  ).rejects.toMatchObject({ code: 'CURRENT_REPORTEE_REQUIRED' });
  await run((manager) =>
    reopenTask(manager, project, parent.taskId, assignee, {
      note: 'Inspect the branch work again',
      idempotencyKey: randomUUID(),
      items: [{ itemId: entry.id, expectedRevision: 3 }],
    }),
  );
  expect(
    (await run((manager) => loadProjectProgress(manager, project))).tasks.get(
      parent.taskId,
    )?.percent,
  ).toBe(0);
});

it('freezes exact evidence and immutable review-note revisions through the real workflow', async () => {
  const { defineDocument, reviseDocument } =
    await import('../src/documents/services/document-definitions.js');
  const { appendAttachment } =
    await import('../src/documents/services/document-files.js');
  const { saveReviewNote } =
    await import('../src/tasks/services/checklists/save-review-note.js');
  const created = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const entry = (
    await queryRows<{ id: string }>(
      db.source.manager,
      'select id from checklists_uuid_rows where task_id=$1',
      [created.taskId],
    )
  )[0]!;
  const document = await run((manager) =>
    defineDocument(manager, project, created.taskId, owner, {
      kind: 'DELIVERABLE',
      checklistItemId: entry.id,
      name: 'Original',
      description: '',
    }),
  );
  const attachment = await run((manager) =>
    appendAttachment(manager, project, document.id, assignee, {
      storageKey: 'isolated/evidence',
      fileName: 'first.txt',
      contentType: 'text/plain',
      byteSize: '5',
      sha256: 'first',
    }),
  );
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      entry.id,
      assignee,
      action('SUBMIT', 1),
    ),
  );
  const first = await run((manager) =>
    saveReviewNote(manager, project, entry.id, owner, {
      body: 'Review',
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
    }),
  );
  expect(first).toHaveProperty('noteId');
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      entry.id,
      owner,
      action('ACCEPT', 3),
    ),
  );
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      entry.id,
      owner,
      action('REOPEN', 4),
    ),
  );
  await run((manager) =>
    reviseDocument(manager, project, document.id, owner, {
      name: 'Updated',
      description: '',
      expectedRevision: 1,
    }),
  );
  const evidence = await queryRows<{
    attachment_id: string;
    definition_revision_id: string;
    display_name: string;
  }>(
    db.source.manager,
    'select attachment_id,definition_revision_id,display_name from checklist_submission_evidence_uuid_rows where document_id=$1',
    [document.id],
  );
  expect(evidence).toEqual([
    {
      attachment_id: attachment.id,
      definition_revision_id: document.currentRevisionId,
      display_name: 'Original',
    },
  ]);
  await expect(
    run((manager) =>
      manager.query(
        "update checklist_submission_evidence set display_name='Changed' where document_pkid=(select pkid from task_documents where id=$1)",
        [document.id],
      ),
    ),
  ).rejects.toBeTruthy();
});

it('replaces multiple resolved assignee relations, replays once and permits clearing the set', async () => {
  const { applyTaskUpdate } =
    await import('../src/tasks/services/tasks/task-updates.js');
  const { AssignTaskDto } =
    await import('../src/tasks/dtos/tasks/task-mutation.dto.js');
  const created = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const memberships = await queryRows<{ id: string }>(
    db.source.manager,
    'select id from project_memberships_uuid_rows where project_id=$1 and user_id=any($2::uuid[]) order by id',
    [project, [owner, assignee]],
  );
  const input = Object.assign(new AssignTaskDto(), {
    assigneeMembershipIds: memberships.map((member) => member.id),
    expectedRevision: 1,
    idempotencyKey: randomUUID(),
  });
  const assign = () =>
    run((manager) =>
      applyTaskUpdate(manager, project, created.taskId, owner, {
        operationName: 'ASSIGN_TASK',
        input,
      }),
    );
  await assign();
  expect(await assign()).toMatchObject({ replayed: true });
  const assigned = await queryRows<{ user_id: string }>(
    db.source.manager,
    "select user_id from task_assignees_uuid_rows where task_id=$1 and status in ('PENDING','ACCEPTED')",
    [created.taskId],
  );
  expect(assigned.map((row) => row.user_id).sort()).toEqual(
    [owner, assignee].sort(),
  );
  await run((manager) =>
    applyTaskUpdate(manager, project, created.taskId, owner, {
      operationName: 'ASSIGN_TASK',
      input: Object.assign(new AssignTaskDto(), {
        assigneeMembershipIds: [],
        expectedRevision: 2,
        idempotencyKey: randomUUID(),
      }),
    }),
  );
  expect(
    await queryRows(
      db.source.manager,
      "select id from task_assignees_uuid_rows where task_id=$1 and status in ('PENDING','ACCEPTED')",
      [created.taskId],
    ),
  ).toEqual([]);
});

async function columnFixture() {
  const statusId = randomUUID();
  await db.source.query(
    "insert into project_statuses(id,project_pkid,name,stage,canonical) values($1,(select pkid from projects where id=$2),'Ordering '||($1::uuid)::text,'TODO',false)",
    [statusId, project],
  );
  const ids: string[] = [];
  for (const rank of [0, 1, 2]) {
    const created = await run((manager) =>
      createTask(manager, project, owner, taskInput()),
    );
    const rows = await queryRows<{ id: string }>(
      db.source.manager,
      'select id from checklists_uuid_rows where task_id=$1',
      [created.taskId],
    );
    const id = rows[0]!.id;
    await db.source.query(
      'update checklists set status_pkid=(select pkid from project_statuses where id=$1),rank=$2 where id=$3',
      [statusId, rank, id],
    );
    ids.push(id);
  }
  return { statusId, ids };
}

async function orderedColumn(statusId: string) {
  return queryRows<{
    id: string;
    rank: number;
    revision: number;
    task_id: string;
    effective_stage: string;
  }>(
    db.source.manager,
    'select id,rank,revision,task_id,effective_stage from checklists_uuid_rows where status_id=$1 order by rank,id',
    [statusId],
  );
}

function placement(
  revision: number,
  beforeItemId: string | null,
  targetStatusId?: string,
) {
  return Object.assign(action('PLACE', revision), {
    placement: { beforeItemId },
    ...(targetStatusId ? { targetStatusId } : {}),
  });
}

it('places cards across parent tasks, replays safely and invalidates stale sibling revisions', async () => {
  const { statusId, ids } = await columnFixture();
  const command = placement(1, ids[0]!, statusId);
  await run((manager) =>
    applyChecklistAction(manager, project, ids[2]!, assignee, command),
  );
  const rows = await orderedColumn(statusId);
  expect(rows.map((row) => row.id)).toEqual([ids[2], ids[0], ids[1]]);
  expect(new Set(rows.map((row) => row.task_id)).size).toBe(3);
  expect(rows.map((row) => row.rank)).toEqual([0, 1, 2]);
  expect(rows.every((row) => row.effective_stage === 'TODO')).toBe(true);
  expect(rows.every((row) => row.revision === 2)).toBe(true);
  const replay = await run((manager) =>
    applyChecklistAction(manager, project, ids[2]!, assignee, command),
  );
  expect(replay.replayed).toBe(true);
  expect(await orderedColumn(statusId)).toEqual(rows);
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[0]!,
        assignee,
        placement(1, null, statusId),
      ),
    ),
  ).rejects.toMatchObject({ code: 'STALE_REVISION' });
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      ids[2]!,
      assignee,
      placement(2, null, statusId),
    ),
  );
  expect((await orderedColumn(statusId)).map((row) => row.id)).toEqual(ids);
});

it('rejects inaccessible or wrong-column targets atomically, including saved outcomes and history', async () => {
  const { statusId, ids } = await columnFixture();
  const before = await orderedColumn(statusId);
  const auditBefore = await db.source.query(
    'select id from audit_events_uuid_rows',
  );
  const savedBefore = await db.source.query(
    'select id from saved_request_results_uuid_rows',
  );
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[0]!,
        outsider,
        placement(1, ids[1]!, statusId),
      ),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[0]!,
        assignee,
        placement(1, randomUUID(), statusId),
      ),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await expect(
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[0]!,
        assignee,
        placement(1, ids[1]!, statuses.IN_PROGRESS),
      ),
    ),
  ).rejects.toMatchObject({ code: 'PLACEMENT_STATUS_MISMATCH' });
  expect(await orderedColumn(statusId)).toEqual(before);
  expect(
    await db.source.query('select id from audit_events_uuid_rows'),
  ).toEqual(auditBefore);
  expect(
    await db.source.query('select id from saved_request_results_uuid_rows'),
  ).toEqual(savedBefore);
});

it('serializes concurrent placements and rolls back failed transactions without duplicate ranks', async () => {
  const { statusId, ids } = await columnFixture();
  const commands = await Promise.allSettled([
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[2]!,
        assignee,
        placement(1, ids[0]!, statusId),
      ),
    ),
    run((manager) =>
      applyChecklistAction(
        manager,
        project,
        ids[2]!,
        assignee,
        placement(1, ids[1]!, statusId),
      ),
    ),
  ]);
  expect(
    commands.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(
    commands.filter((result) => result.status === 'rejected'),
  ).toHaveLength(1);
  const before = await orderedColumn(statusId);
  const current = before.find((row) => row.id === ids[2])!;
  await expect(
    run(async (manager) => {
      await applyChecklistAction(
        manager,
        project,
        ids[2]!,
        assignee,
        placement(current.revision, null, statusId),
      );
      throw new Error('Rollback test');
    }),
  ).rejects.toThrow('Rollback test');
  expect(await orderedColumn(statusId)).toEqual(before);
  expect(before.map((row) => row.rank)).toEqual([0, 1, 2]);
});

it('does not accept a placement anchor from a task the actor cannot see', async () => {
  const { statusId, ids } = await columnFixture();
  const before = await orderedColumn(statusId);
  const role = randomUUID();
  const memberships = await queryRows<{ role_id: string }>(
    db.source.manager,
    'select role_id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
    [project, assignee],
  );
  await db.source.query(
    "insert into project_roles(id,project_pkid,name,permissions) values($1,(select pkid from projects where id=$2),'Restricted ordering','[]'::jsonb)",
    [role, project],
  );
  await db.source.query(
    'update project_memberships set role_pkid=(select pkid from project_roles where id=$1) where project_pkid=(select pkid from projects where id=$2) and user_pkid=(select pkid from users where id=$3)',
    [role, project, assignee],
  );
  await db.source.query(
    'delete from task_assignees where task_pkid=(select pkid from tasks where id=$1)',
    [before[1]!.task_id],
  );
  try {
    await expect(
      run((manager) =>
        applyChecklistAction(
          manager,
          project,
          ids[0]!,
          assignee,
          placement(1, ids[1]!, statusId),
        ),
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await orderedColumn(statusId)).toEqual(before);
  } finally {
    await db.source.query(
      'update project_memberships set role_pkid=(select pkid from project_roles where id=$1) where project_pkid=(select pkid from projects where id=$2) and user_pkid=(select pkid from users where id=$3)',
      [memberships[0]!.role_id, project, assignee],
    );
  }
});

it('reorders accepted cards across tasks without changing their status or immutable review history', async () => {
  const { statusId, ids } = await columnFixture();
  for (const id of ids.slice(0, 2)) {
    await run((manager) =>
      applyChecklistAction(manager, project, id, assignee, action('SUBMIT', 1)),
    );
    await run((manager) =>
      applyChecklistAction(manager, project, id, owner, action('ACCEPT', 2)),
    );
  }
  const attempts = await db.source.query(
    'select id,outcome,attempt_number,decided_at from checklist_submissions_uuid_rows where checklist_entry_id=any($1::uuid[]) order by id',
    [ids.slice(0, 2)],
  );
  await run((manager) =>
    applyChecklistAction(
      manager,
      project,
      ids[1]!,
      assignee,
      placement(3, ids[0]!, statuses.DONE),
    ),
  );
  const done = await orderedColumn(statuses.DONE);
  expect(
    done.filter((row) => ids.includes(row.id)).map((row) => row.id),
  ).toEqual([ids[1], ids[0]]);
  expect(done.every((row) => row.effective_stage === 'DONE')).toBe(true);
  expect(
    await db.source.query(
      'select id,outcome,attempt_number,decided_at from checklist_submissions_uuid_rows where checklist_entry_id=any($1::uuid[]) order by id',
      [ids.slice(0, 2)],
    ),
  ).toEqual(attempts);
  expect(await orderedColumn(statusId)).toHaveLength(1);
});

it('preserves empty detail updates and replays their original revision without extra history', async () => {
  const { applyTaskUpdate } =
    await import('../src/tasks/services/tasks/task-updates.js');
  const { Task } = await import('../src/tasks/entities/task.entity.js');
  const created = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const before = await db.source.manager.findOneOrFail(Task, {
    where: { id: created.taskId },
  });
  const operation = {
    operationName: 'UPDATE_TASK' as const,
    input: { expectedRevision: before.revision, idempotencyKey: randomUUID() },
  };
  const first = await run((manager) =>
    applyTaskUpdate(manager, project, before.id, owner, operation),
  );
  const replay = await run((manager) =>
    applyTaskUpdate(manager, project, before.id, owner, operation),
  );
  expect(first.replayed).toBe(false);
  expect(replay.replayed).toBe(true);
  expect(replay.receipt).toEqual(first.receipt);
  const after = await db.source.manager.findOneOrFail(Task, {
    where: { id: before.id },
  });
  expect({
    title: after.title,
    description: after.description,
    revision: after.revision,
  }).toEqual({
    title: before.title,
    description: before.description,
    revision: before.revision + 1,
  });
});

it('keeps legacy planned dates, schedule history and retry results at the creation boundary', async () => {
  const { Task } = await import('../src/tasks/entities/task.entity.js');
  const request: ILegacyTaskCreationInput = {
    ...taskInput(),
    plannedStartDate: '2026-11-16',
    plannedEndDate: '2026-11-18',
    durationDays: 2,
    isManuallyScheduled: true,
    manualScheduleReason: 'Agreed plan',
  };
  const create = () =>
    run((manager) =>
      writeSubmissionTask(manager, project, owner, request, {
        recalculate: false,
      }),
    );
  const first = await create();
  const replay = await create();
  expect(replay).toEqual({ taskId: first.taskId, replayed: true });
  const task = await db.source.manager.findOneOrFail(Task, {
    where: { id: first.taskId },
  });
  expect(task.manualStartDate).toBe(request.plannedStartDate);
  expect(task.manualFinishDate).toBe(request.plannedEndDate);
  const events = await db.source.query(
    "select event_type,metadata from audit_events_uuid_rows where task_id=$1 and event_type in ('TASK_CREATED','SCHEDULE_OVERRIDE_CHANGED') order by event_type",
    [first.taskId],
  );
  expect(events).toEqual([
    {
      event_type: 'SCHEDULE_OVERRIDE_CHANGED',
      metadata: { reason: request.manualScheduleReason },
    },
    {
      event_type: 'TASK_CREATED',
      metadata: { manualScheduleReason: request.manualScheduleReason },
    },
  ]);
  // This shared project is recalculated by later tests; remove this fixture's manual bounds.
  await db.source.manager.update(
    Task,
    { id: first.taskId },
    {
      manualStartDate: null,
      manualFinishDate: null,
    },
  );
});

it('returns the same explicit checklist snapshot on writes and retries, including derived branched source stage', async () => {
  const { Checklist } =
    await import('../src/tasks/entities/checklist.entity.js');
  const { lockChecklistEntry, readChecklistEntry } =
    await import('../src/tasks/queries/checklists/read-checklist-entry.js');
  const { branchChecklistEntry } =
    await import('../src/tasks/services/tasks/branch-checklist-entry.js');
  const created = await run((manager) =>
    createTask(manager, project, owner, taskInput()),
  );
  const entry = await db.source.manager.findOneOrFail(Checklist, {
    where: { task: { id: created.taskId } },
  });
  const before = await run(async (manager) => {
    await lockChecklistEntry(manager, project, entry.id);
    return readChecklistEntry(manager, project, entry.id);
  });
  expect(before).toMatchObject({
    id: entry.id,
    projectId: project,
    taskId: created.taskId,
    statusId: statuses.TODO,
    effectiveStage: 'TODO',
  });
  expect(
    Object.keys(before).some((key) => key.includes('_') || key === 'pkid'),
  ).toBe(false);
  const input = Object.assign(action('MOVE', entry.revision), {
    targetStatusId: statuses.IN_PROGRESS,
  });
  const first = await run((manager) =>
    applyChecklistAction(manager, project, entry.id, assignee, input),
  );
  const replay = await run((manager) =>
    applyChecklistAction(manager, project, entry.id, assignee, input),
  );
  expect(replay.current).toEqual(first.current);
  const child = await run((manager) =>
    branchChecklistEntry(manager, project, entry.id, assignee, {
      expectedRevision: entry.revision + 1,
      idempotencyKey: randomUUID(),
      title: 'Child',
      assigneeMembershipIds: [],
      checklist: [{ title: 'Work' }],
    }),
  );
  const branched = await run((manager) =>
    applyChecklistAction(manager, project, entry.id, assignee, input),
  );
  expect(branched.replayed).toBe(true);
  expect(branched.current).toMatchObject({
    effectiveStage: 'TODO',
    linkedChildTaskId: child.childTaskId,
  });
  expect(branched.current.statusId).toBeUndefined();
});

it('keeps created checklist identities in input order even when rank order differs', async () => {
  const { Checklist } =
    await import('../src/tasks/entities/checklist.entity.js');
  const { saveNewTaskRecords: saveTaskRecords } =
    await import('../src/tasks/services/tasks/save-new-task-records.js');
  const { saveChecklistSchedulingInputs } =
    await import('../src/tasks/services/tasks/task-submission-records.js');
  const { mapCreatedChecklistIds } =
    await import('../src/tasks/helpers/tasks/map-created-checklist-ids.js');
  const definitions = [
    {
      localId: 'first',
      title: 'First',
      description: 'First detail',
      durationDays: 2,
      deliverables: [],
    },
    {
      localId: 'second',
      title: 'Second',
      description: 'Second detail',
      durationDays: 5,
      deliverables: [],
    },
  ];
  const created = await run(async (manager) => {
    const result = await saveTaskRecords(manager, {
      projectId: project,
      actorUserId: owner,
      assigneeUserIds: [],
      input: {
        title: 'Explicit checklist identities',
        description: '',
        dependencies: [],
        checklist: definitions.map((entry, index) => ({
          title: entry.title,
          description: '',
          orderIndex: index === 0 ? 20 : 10,
        })),
      },
    });
    const ids = mapCreatedChecklistIds(definitions, result.checklistEntries);
    await saveChecklistSchedulingInputs(manager, definitions, ids);
    return { taskId: result.task.id, ids };
  });
  const rows = await db.source.manager.find(Checklist, {
    where: { task: { id: created.taskId } },
    order: { rank: 'ASC' },
  });
  expect(
    rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      duration: Number(row.durationDays),
    })),
  ).toEqual([
    {
      id: created.ids.get('second'),
      title: 'Second',
      description: 'Second detail',
      duration: 5,
    },
    {
      id: created.ids.get('first'),
      title: 'First',
      description: 'First detail',
      duration: 2,
    },
  ]);
});
