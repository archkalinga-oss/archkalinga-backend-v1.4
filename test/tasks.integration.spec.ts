import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, it, expect } from 'vitest';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import { lockProject, queryRows } from '../src/database/query.js';
import { writeSubmissionTask as createTask } from '../src/tasks/services/creation/write-submission-task.js';
import { applyChecklistAction } from '../src/tasks/workflows/apply-checklist-action.js';
import { loadProjectProgress } from '../src/tasks/queries/tasks/calculate-project-progress.js';
import type { TaskRecordInput } from '../src/tasks/interfaces/task-record-input.js';
import { ChecklistActionDto } from '../src/tasks/dtos/checklists/checklist-action.dto.js';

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

function taskInput(key = randomUUID()): TaskRecordInput {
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
  for (const input of [
    Object.assign(taskInput(), { assignedMembers: [{ userId: outsider }] }),
    Object.assign(taskInput(), { dependencyIds: [randomUUID()] }),
  ])
    await expect(
      run((manager) => createTask(manager, project, owner, input)),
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
    await import('../src/tasks/services/structure/branch-checklist-entry.js');
  const { reopenTask } =
    await import('../src/tasks/services/structure/reopen-task.js');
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
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
      assigneeMembershipIds: [membership.id],
      checklist: [{ title: 'Executable child' }],
    }),
  );
  const childId =
    typeof child.childTaskId === 'string' ? child.childTaskId : '';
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
        idempotencyKey: randomUUID(),
        items: [{ itemId: entry.id, expectedRevision: 3 }],
      }),
    ),
  ).rejects.toMatchObject({ code: 'CURRENT_REPORTEE_REQUIRED' });
  await run((manager) =>
    reopenTask(manager, project, parent.taskId, assignee, {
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
    await import('../src/tasks/services/updates/task-updates.js');
  const { AssignTaskDto } =
    await import('../src/tasks/dtos/updates/task-mutation.dto.js');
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
    'select user_id from task_assignees_uuid_rows where task_id=$1',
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
      'select id from task_assignees_uuid_rows where task_id=$1',
      [created.taskId],
    ),
  ).toEqual([]);
});
