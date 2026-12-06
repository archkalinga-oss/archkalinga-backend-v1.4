import { plainToInstance } from 'class-transformer';
import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { requireFound } from '../src/common/errors/domain-error.js';
import { Storage } from '../src/common/storage/storage.js';
import { Database } from '../src/database/database.js';
import { lockProject } from '../src/database/locks.js';
import { TaskDocumentAttachment } from '../src/documents/entities/task-document-attachment.entity.js';
import { defineDocument } from '../src/documents/services/document-definitions.js';
import { appendAttachment } from '../src/documents/services/document-files.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { EditTaskSubmissionDto } from '../src/tasks/dtos/tasks/edit-task-submission.dto.js';
import { TaskSubmissionDto } from '../src/tasks/dtos/tasks/task-submission.dto.js';
import { Checklist } from '../src/tasks/entities/checklist.entity.js';
import { Task } from '../src/tasks/entities/task.entity.js';
import { TaskCreationService } from '../src/tasks/services/tasks/task-creation.service.js';
import { TaskUpdateService } from '../src/tasks/services/tasks/task-update.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { isolatedDatabase } from './support/isolated-database.js';

class MemoryStorage extends Storage {
  readonly objects = new Map<string, Buffer>();

  readonly removed: string[] = [];

  failPut = false;

  failRemove = false;

  override async put(key: string, bytes: Buffer): Promise<void> {
    this.objects.set(key, bytes);
    if (this.failPut) throw new Error('Ambiguous upload failure');
  }

  override async remove(key: string): Promise<void> {
    if (this.failRemove) throw new Error('Cleanup unavailable');
    this.removed.push(key);
    this.objects.delete(key);
  }
}

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let db: Database;

let projectId: string;

let membershipId: string;

let storage: MemoryStorage;

const owner = randomUUID();

process.env.SECRET_KEY =
  'isolated-task-submission-secret-over-thirty-two-characters';

process.env.NODE_ENV = 'test';

beforeAll(async () => {
  isolated = await isolatedDatabase();
  db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  storage = new MemoryStorage();
  await isolated.source.manager.insert(User, {
    id: owner,
    email: 'task-submission@example.test',
    displayName: 'Task owner',
    passwordHash: 'unused',
  });
  const workspace = await new WorkspacesService(db).create(owner, {
    name: 'Task submissions',
  });
  const project = await new ProjectsService(db).create(owner, workspace.id, {
    name: 'Task project',
    timezone: 'UTC',
  });
  projectId = project.id;
  membershipId = (
    await isolated.source.manager.findOneByOrFail(ProjectMembership, {
      project: { id: projectId },
      user: { id: owner },
    })
  ).id;
});

afterAll(async () => {
  if (isolated) await isolated.close();
});

function input(key = randomUUID()) {
  return plainToInstance(TaskSubmissionDto, {
    idempotencyKey: key,
    task: { title: 'Task to create', assigneeMembershipIds: [membershipId] },
    checklists: [
      { localId: 'first', title: 'First', deliverables: [{ name: 'Proof' }] },
      { localId: 'second', title: 'Second' },
    ],
    dependencies: [{ predecessor: 'first', successor: 'second', type: 'FS' }],
  });
}

const upload = () => ({
  fileKey: 'starter',
  name: 'starter.txt',
  contentType: 'text/plain',
  bytes: Buffer.from('private bytes'),
});

it('creates checklist dependencies/documents once with a single immutable run and replays concurrent requests', async () => {
  const request = input();
  const before = await isolated.source.manager.count(Task);
  const runs = await isolated.source.query(
    'select id from task_schedule_calculation_runs',
  );
  const results = await Promise.all([
    new TaskCreationService(db, storage).createTask(
      projectId,
      owner,
      request,
      [],
    ),
    new TaskCreationService(db, storage).createTask(
      projectId,
      owner,
      request,
      [],
    ),
  ]);
  expect(results[0].receipt).toEqual(results[1].receipt);
  expect(results.map((r) => r.replayed).sort()).toEqual([false, true]);
  expect(await isolated.source.manager.count(Task)).toBe(before + 1);
  expect(
    await isolated.source.query(
      "select operation_name from saved_request_results_uuid_rows where result->>'taskId'=$1",
      [results[0].receipt.taskId],
    ),
  ).toEqual([{ operation_name: 'CREATE_TASK_SUBMISSION' }]);
  expect(
    await isolated.source.query(
      "select event_type from audit_events_uuid_rows where task_id=$1 and event_type in ('TASK_CREATED','TASK_SUBMISSION_CREATED') order by event_type",
      [results[0].receipt.taskId],
    ),
  ).toEqual([
    { event_type: 'TASK_CREATED' },
    { event_type: 'TASK_SUBMISSION_CREATED' },
  ]);

  expect(
    await isolated.source.query(
      'select id from task_schedule_calculation_runs',
    ),
  ).toHaveLength(runs.length + 1);
  const entries = await isolated.source.manager.find(Checklist, {
    where: { task: { id: results[0].receipt.taskId } },
    order: { rank: 'ASC' },
  });
  const edges = await isolated.source.query(
    'select predecessor_id,successor_id from checklist_dependencies_uuid_rows where predecessor_id=$1',
    [requireFound(entries[0]).id],
  );
  expect(edges).toEqual([
    {
      predecessor_id: requireFound(entries[0]).id,
      successor_id: requireFound(entries[1]).id,
    },
  ]);
  const storedEdges = await isolated.source.query(
    'select predecessor_pkid,successor_pkid from checklist_dependencies where predecessor_pkid=$1',
    [requireFound(entries[0]).pkid],
  );
  expect(storedEdges).toEqual([
    {
      predecessor_pkid: requireFound(entries[0]).pkid,
      successor_pkid: requireFound(entries[1]).pkid,
    },
  ]);
  await expect(
    new TaskCreationService(db, storage).createTask(
      projectId,
      owner,
      { ...request, task: { ...request.task, title: 'Different' } },
      [],
    ),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
});

it('rejects invalid local graphs before uploading and compensates an ambiguous failed put', async () => {
  const request = input();
  request.dependencies = [
    { predecessor: 'missing', successor: 'first', type: 'FS', lagDays: 0 },
  ];
  request.starterDocuments = [
    { mode: 'UPLOAD', fileKey: 'starter', name: 'Starter', description: '' },
  ];
  const count = storage.objects.size;
  await expect(
    new TaskCreationService(db, storage).createTask(projectId, owner, request, [
      upload(),
    ]),
  ).rejects.toMatchObject({ code: 'UNKNOWN_LOCAL_ID' });
  expect(storage.objects.size).toBe(count);
  request.dependencies = [];
  storage.failPut = true;
  try {
    await expect(
      new TaskCreationService(db, storage).createTask(
        projectId,
        owner,
        request,
        [upload()],
      ),
    ).rejects.toThrow('Ambiguous upload failure');
    expect(storage.objects.size).toBe(count);
    expect(storage.removed.length).toBeGreaterThan(0);
  } finally {
    storage.failPut = false;
  }
});

it('late delivery failure rolls back task, history, saved outcome and schedule and removes staged files', async () => {
  const request = input();
  request.starterDocuments = [
    { mode: 'UPLOAD', fileKey: 'starter', name: 'Starter', description: '' },
  ];
  const before = await isolated.source.manager.count(Task);
  const runs = await isolated.source.query(
    'select id from task_schedule_calculation_runs',
  );
  const bytes = storage.objects.size;
  await isolated.source.query(
    "create function reject_task_submission_event() returns trigger language plpgsql as $$ begin if NEW.event_type='TASK_SUBMISSION_CREATED' then raise exception 'task-submission event failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_task_submission_event before insert on event_deliveries for each row execute function reject_task_submission_event()',
  );
  try {
    await expect(
      new TaskCreationService(db, storage).createTask(
        projectId,
        owner,
        request,
        [upload()],
      ),
    ).rejects.toThrow('task-submission event failure');
    expect(await isolated.source.manager.count(Task)).toBe(before);
    expect(
      await isolated.source.query(
        'select id from task_schedule_calculation_runs',
      ),
    ).toHaveLength(runs.length);
    expect(
      await isolated.source.query(
        'select id from saved_request_results where idempotency_key=$1',
        [request.idempotencyKey],
      ),
    ).toHaveLength(0);
    expect(storage.objects.size).toBe(bytes);
  } finally {
    await isolated.source.query(
      'drop trigger reject_task_submission_event on event_deliveries',
    );
    await isolated.source.query('drop function reject_task_submission_event()');
  }
});

it('references the exact source attachment without copying or deleting its bytes and branches once', async () => {
  const source = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    input(),
    [],
  );
  const { TaskAssignmentConsentService } =
    await import('../src/tasks/services/tasks/task-assignment-consent.service.js');
  await new TaskAssignmentConsentService(db).decide(
    projectId,
    source.receipt.taskId,
    owner,
    { decision: 'ACCEPT', expectedRevision: 1, idempotencyKey: randomUUID() },
  );
  const sourceEntry = await isolated.source.manager.findOneByOrFail(Checklist, {
    task: { id: source.receipt.taskId },
    rank: 0,
  });
  const attachment = await db.transaction(async (manager) => {
    await lockProject(manager, projectId);
    const definition = await defineDocument(
      manager,
      projectId,
      source.receipt.taskId,
      owner,
      {
        kind: 'DELIVERABLE',
        checklistItemId: sourceEntry.id,
        name: 'Source',
        description: '',
      },
    );
    return appendAttachment(manager, projectId, definition.id, owner, {
      storageKey: 'existing/source-version',
      fileName: 'original.txt',
      contentType: 'text/plain',
      byteSize: '5',
      sha256: 'original',
    });
  });
  storage.objects.set(attachment.storageKey, Buffer.from('source'));
  const request = input();
  request.starterDocuments = [
    {
      mode: 'FROM_DELIVERABLE',
      sourceAttachmentId: attachment.id,
      name: 'Pinned',
      description: '',
    },
  ];
  const target = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    request,
    [],
  );
  const targetFiles = await isolated.source.manager
    .createQueryBuilder(TaskDocumentAttachment, 'file')
    .innerJoin('file.document', 'document')
    .leftJoin('file.sourceAttachment', 'source')
    .addSelect('source.id')
    .where('document.task_pkid=(select pkid from tasks where id=:id)', {
      id: target.receipt.taskId,
    })
    .getMany();
  expect(requireFound(targetFiles[0]).sourceAttachment?.id).toBe(attachment.id);
  expect(requireFound(targetFiles[0]).storageKey).toBe(attachment.storageKey);
  expect(storage.objects.has(attachment.storageKey)).toBe(true);
  const branch = input();
  branch.branchFrom = { checklistItemId: sourceEntry.id, expectedRevision: 1 };
  const child = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    branch,
    [],
  );
  const replay = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    branch,
    [],
  );
  expect(replay.replayed).toBe(true);
  expect(replay.receipt).toEqual(child.receipt);
  expect(
    await isolated.source.query(
      "select operation_name from saved_request_results_uuid_rows where result->>'taskId'=$1 or result->>'childTaskId'=$1",
      [child.receipt.taskId],
    ),
  ).toEqual([{ operation_name: 'CREATE_TASK_SUBMISSION' }]);
  expect(
    await isolated.source.query(
      "select event_type from audit_events_uuid_rows where resource_id=$1 and event_type='CHECKLIST_BRANCHED'",
      [sourceEntry.id],
    ),
  ).toEqual([{ event_type: 'CHECKLIST_BRANCHED' }]);

  expect(
    (
      await isolated.source.manager.findOneOrFail(Checklist, {
        where: { id: sourceEntry.id },
        relations: { linkedChildTask: true },
        select: { linkedChildTask: { id: true } },
      })
    ).linkedChildTask?.id,
  ).toBe(child.receipt.taskId);
});

it('updates through the separate command with one retry receipt and no creation events', async () => {
  const created = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    input(),
    [],
  );
  const taskId = created.receipt.taskId;
  const task = await isolated.source.manager.findOneOrFail(Task, {
    where: { id: taskId },
  });
  const patch = plainToInstance(EditTaskSubmissionDto, {
    idempotencyKey: randomUUID(),
    expectedRevision: task.revision,
    task: { title: 'Updated through update command' },
  });
  const updated = await new TaskUpdateService(db, storage).editTask(
    projectId,
    taskId,
    owner,
    patch,
    [],
  );
  const replay = await new TaskUpdateService(db, storage).editTask(
    projectId,
    taskId,
    owner,
    patch,
    [],
  );
  expect(updated.replayed).toBe(false);
  expect(replay.replayed).toBe(true);
  expect(replay.receipt).toEqual(updated.receipt);
  const stored = await isolated.source.manager.findOneOrFail(Task, {
    where: { id: taskId },
  });
  expect(stored.title).toBe('Updated through update command');
  expect(stored.revision).toBe(task.revision + 1);
  expect(
    await isolated.source.query(
      "select operation_name from saved_request_results_uuid_rows where result->>'taskId'=$1 order by operation_name",
      [taskId],
    ),
  ).toEqual([
    { operation_name: 'CREATE_TASK_SUBMISSION' },
    { operation_name: 'EDIT_TASK_SUBMISSION' },
  ]);
  expect(
    await isolated.source.query(
      "select event_type from audit_events_uuid_rows where task_id=$1 and event_type in ('TASK_CREATED','TASK_SUBMISSION_CREATED','TASK_SUBMISSION_EDITED') order by event_type",
      [taskId],
    ),
  ).toEqual([
    { event_type: 'TASK_CREATED' },
    { event_type: 'TASK_SUBMISSION_CREATED' },
    { event_type: 'TASK_SUBMISSION_EDITED' },
  ]);
});

it('retains dependency identities when a form supplies the same facts in a different property order', async () => {
  const { ChecklistDependency } =
    await import('../src/tasks/entities/checklist-dependency.entity.js');
  const created = await new TaskCreationService(db, storage).createTask(
    projectId,
    owner,
    input(),
    [],
  );
  const taskId = created.receipt.taskId;
  const entries = await isolated.source.manager.find(Checklist, {
    where: { task: { id: taskId } },
    order: { rank: 'ASC' },
  });
  const edges = async () =>
    (
      await isolated.source.manager.find(ChecklistDependency, {
        where: { predecessor: { task: { id: taskId } } },
        select: { id: true, pkid: true, revision: true },
        order: { id: 'ASC' },
      })
    ).map((edge) => ({ id: edge.id, revision: edge.revision }));
  const before = await edges();
  const task = await isolated.source.manager.findOneOrFail(Task, {
    where: { id: taskId },
  });
  await new TaskUpdateService(db, storage).editTask(
    projectId,
    taskId,
    owner,
    {
      idempotencyKey: randomUUID(),
      expectedRevision: task.revision,
      dependencies: [
        {
          type: 'FS',
          successor: requireFound(entries[1]).id,
          predecessor: requireFound(entries[0]).id,
        },
      ],
    },
    [],
  );
  expect(await edges()).toEqual(before);
});

it('retains initial creation history and applies reportee changes in completion for create and edit', async () => {
  const reviewer = randomUUID();
  await isolated.source.transaction(async (manager) => {
    await manager.insert(User, {
      id: reviewer,
      email: `${reviewer}@example.test`,
      displayName: 'Reviewer',
      passwordHash: 'unused',
    });
    await manager.query(
      `insert into workspace_members(workspace_pkid,user_pkid,role_pkid)
       select workspace_pkid,(select pkid from users where id=$1),role_pkid from workspace_members where user_pkid=(select pkid from users where id=$2)`,
      [reviewer, owner],
    );
    await manager.query(
      `insert into project_memberships(project_pkid,user_pkid,role_pkid)
       select project_pkid,(select pkid from users where id=$1),role_pkid from project_memberships where project_pkid=(select pkid from projects where id=$2) and user_pkid=(select pkid from users where id=$3)`,
      [reviewer, projectId, owner],
    );
  });
  const reviewerMembership = await isolated.source.manager.findOneByOrFail(
    ProjectMembership,
    { project: { id: projectId }, user: { id: reviewer } },
  );
  const request = input();
  request.task.reporteeMembershipId = reviewerMembership.id;
  request.task.rank = 11;
  request.task.durationDays = 3;
  const service = new TaskCreationService(db, storage);
  const first = await service.createTask(projectId, owner, request, []);
  expect(first.current).toMatchObject({
    rank: 11,
    durationDays: '3.0000',
    reporteeUserId: reviewer,
  });
  const events: {
    event_type: string;
    after_snapshot: Record<string, unknown>;
  }[] = await isolated.source.query(
    "select event_type,\"after\" as after_snapshot from audit_events_uuid_rows where task_id=$1 and event_type in ('TASK_CREATED','TASK_SUBMISSION_CREATED') order by event_type",
    [first.receipt.taskId],
  );
  expect(events).toMatchObject([
    {
      event_type: 'TASK_CREATED',
      after_snapshot: { rank: 0, durationDays: null, reporteeUserId: owner },
    },
    {
      event_type: 'TASK_SUBMISSION_CREATED',
      after_snapshot: {
        rank: 11,
        durationDays: '3.0000',
        reporteeUserId: reviewer,
      },
    },
  ]);
  expect(
    (await service.createTask(projectId, owner, request, [])).receipt,
  ).toEqual(first.receipt);
  const patch = plainToInstance(EditTaskSubmissionDto, {
    idempotencyKey: randomUUID(),
    expectedRevision: requireFound(first.current).revision,
    task: {
      title: 'Edited with focused writers',
      reporteeMembershipId: membershipId,
    },
  });
  const editor = new TaskUpdateService(db, storage);
  const edited = await editor.editTask(
    projectId,
    first.receipt.taskId,
    reviewer,
    patch,
    [],
  );
  expect(edited.current).toMatchObject({
    title: 'Edited with focused writers',
    durationDays: '3.0000',
    rank: 11,
    reporteeUserId: owner,
  });
  expect(
    await isolated.source.query(
      "select id from audit_events_uuid_rows where task_id=$1 and event_type='TASK_ASSIGNMENT_REQUESTED'",
      [first.receipt.taskId],
    ),
  ).toHaveLength(1);
});

it('rechecks explicitly selected users before replaying a saved creation', async () => {
  const recipient = randomUUID();
  await isolated.source.manager.insert(User, {
    id: recipient,
    email: `${recipient}@example.test`,
    displayName: 'Offer recipient',
    passwordHash: 'unused',
  });
  const request = input();
  request.task.assigneeMembershipIds = [];
  request.task.assigneeUserIds = [recipient];
  const service = new TaskCreationService(db, storage);
  const first = await service.createTask(projectId, owner, request, []);
  await isolated.source.manager.update(
    User,
    { id: recipient },
    { disabledAt: new Date() },
  );
  await expect(
    service.createTask(projectId, owner, request, []),
  ).rejects.toMatchObject({ code: 'ASSIGNEE_UNAVAILABLE' });
  expect(
    await isolated.source.manager.count(Task, {
      where: { id: first.receipt.taskId },
    }),
  ).toBe(1);
});
