import { listChecklistSubmissions } from '../src/tasks/queries/checklists/submission-history.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import {
  defineDocument,
  reviseDocument,
} from '../src/documents/services/document-definitions.js';
import {
  appendAttachment,
  referenceDocument,
  tombstoneAttachment,
} from '../src/documents/services/document-files.js';
import {
  listTaskDocuments,
  documentHistory,
} from '../src/documents/queries/document-queries.js';
import { DocumentListDto } from '../src/documents/dtos/document.dto.js';
import { lockProject } from '../src/database/query.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

const user = randomUUID(),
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
    for (const id of [user, outsider])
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
    await manager.query(
      'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) values((select pkid from workspaces where id=$1),(select pkid from users where id=$2),(select pkid from workspace_roles where id=$3))',
      [workspace, user, wr],
    );
    await manager.query(
      'insert into projects(id,workspace_pkid,name,created_by_user_pkid) values($1,(select pkid from workspaces where id=$2),$3,(select pkid from users where id=$4))',
      [project, workspace, 'Project', user],
    );
    await manager.query(
      'insert into project_roles(id,project_pkid,name) values($1,(select pkid from projects where id=$2),$3)',
      [pr, project, 'Member'],
    );
    await manager.query(
      'insert into project_memberships(project_pkid,user_pkid,role_pkid) values((select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from project_roles where id=$3))',
      [project, user, pr],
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

it('models exactly 41 application entities without implicit join tables and preserves inherited schema', async () => {
  expect(database.source.entityMetadatas).toHaveLength(41);
  const tables: unknown = await database.source.query(
    "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name<>'typeorm_migrations'",
  );
  expect(tables).toHaveLength(41);
});

it('rejects outsiders and rolls back invalid document ownership without partial history', async () => {
  await expect(
    run((manager) =>
      defineDocument(manager, project, task, outsider, {
        kind: 'REFERENCE',
        name: 'Hidden',
        description: '',
      }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await expect(
    run((manager) =>
      defineDocument(manager, project, task, user, {
        kind: 'DELIVERABLE',
        checklistItemId: randomUUID(),
        name: 'Invalid',
        description: '',
      }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  const rows: unknown = await database.source.query(
    'select id from task_documents_uuid_rows',
  );
  expect(rows).toHaveLength(0);
});

it('pins source file identity and retains old definition and accepted evidence after later versions', async () => {
  const document = await run((manager) =>
    defineDocument(manager, project, task, user, {
      kind: 'DELIVERABLE',
      checklistItemId: entry,
      name: 'First',
      description: '',
    }),
  );
  const first = await run((manager) =>
    appendAttachment(manager, project, document.id, user, {
      storageKey: 'isolated/first',
      fileName: 'first.pdf',
      contentType: 'application/pdf',
      byteSize: '7',
      sha256: 'first',
    }),
  );
  const starter = await run((manager) =>
    defineDocument(manager, project, task, user, {
      kind: 'STARTER',
      name: 'Pinned',
      description: '',
    }),
  );
  const pinned = await run((manager) =>
    referenceDocument(manager, project, starter.id, user, {
      sourceAttachmentId: first.id,
      expectedRevision: 1,
    }),
  );
  const submission = randomUUID();
  await run(async (manager) => {
    await manager.query(
      'insert into checklist_submissions(id,project_pkid,checklist_entry_pkid,attempt_number,submitted_by_user_pkid) values($1,(select pkid from projects where id=$2),(select pkid from checklists where id=$3),1,(select pkid from users where id=$4))',
      [submission, project, entry, user],
    );
    await manager.query(
      "update checklists set status_pkid=(select pkid from project_statuses where id=$1),effective_stage='IN_REVIEW' where id=$2",
      [statuses.IN_REVIEW, entry],
    );
    await manager.query(
      'insert into checklist_submission_evidence(project_pkid,submission_pkid,document_pkid,attachment_pkid,definition_revision_pkid,display_name,file_name) values((select pkid from projects where id=$1),(select pkid from checklist_submissions where id=$2),(select pkid from task_documents where id=$3),(select pkid from task_document_attachments where id=$4),(select pkid from task_document_revisions where id=$5),$6,$7)',
      [
        project,
        submission,
        document.id,
        first.id,
        document.currentRevisionId,
        'First',
        'first.pdf',
      ],
    );
    await manager.query(
      "update checklist_submissions set outcome='ACCEPTED',decided_by_user_pkid=(select pkid from users where id=$1),decided_at=now() where id=$2",
      [user, submission],
    );
    await manager.query(
      "update checklists set status_pkid=(select pkid from project_statuses where id=$1),effective_stage='DONE' where id=$2",
      [statuses.DONE, entry],
    );
  });
  await expect(
    run((manager) =>
      reviseDocument(manager, project, document.id, user, {
        name: 'Blocked',
        description: '',
        expectedRevision: 1,
      }),
    ),
  ).rejects.toMatchObject({ code: 'REOPEN_BEFORE_STRUCTURE_CHANGE' });
  await run(async (manager) => {
    await manager.query(
      "update checklists set status_pkid=(select pkid from project_statuses where id=$1),effective_stage='IN_PROGRESS' where id=$2",
      [statuses.IN_PROGRESS, entry],
    );
  });
  const next = await run((manager) =>
    reviseDocument(manager, project, document.id, user, {
      name: 'Next',
      description: '',
      expectedRevision: 1,
    }),
  );
  await run((manager) =>
    appendAttachment(manager, project, document.id, user, {
      storageKey: 'isolated/second',
      fileName: 'second.pdf',
      contentType: 'application/pdf',
      byteSize: '8',
      sha256: 'second',
    }),
  );
  await expect(
    run((manager) =>
      reviseDocument(manager, project, document.id, user, {
        name: 'Stale',
        description: '',
        expectedRevision: 1,
      }),
    ),
  ).rejects.toMatchObject({ code: 'STALE_REVISION' });
  const priorHistory = await run((manager) =>
    listChecklistSubmissions(manager, project, entry, user, {
      offset: 0,
      limit: 20,
    }),
  );
  expect(priorHistory[0]).toMatchObject({
    projectId: project,
    checklistItemId: entry,
    outcome: 'ACCEPTED',
    notes: [],
  });
  expect(priorHistory[0]?.evidence[0]).toMatchObject({
    attachmentId: first.id,
    definitionRevisionId: document.currentRevisionId,
    fileAvailable: true,
  });
  await run((manager) => tombstoneAttachment(manager, project, first.id, user));
  const retainedHistory = await run((manager) =>
    listChecklistSubmissions(manager, project, entry, user, {
      offset: 0,
      limit: 20,
    }),
  );
  expect(retainedHistory[0]?.evidence[0]).toMatchObject({
    attachmentId: first.id,
    definitionRevisionId: document.currentRevisionId,
    fileAvailable: false,
  });
  const history = await run((manager) =>
    documentHistory(manager, project, starter.id, user, new DocumentListDto()),
  );
  expect(history.currentVersion?.id).toBe(pinned.id);
  const evidence: unknown = await database.source.query(
    'select attachment_id,definition_revision_id from checklist_submission_evidence_uuid_rows where submission_id=$1',
    [submission],
  );
  expect(evidence).toEqual([
    {
      attachment_id: first.id,
      definition_revision_id: document.currentRevisionId,
    },
  ]);
  expect(next.id).not.toBe(document.currentRevisionId);
});

it('serializes concurrent definition edits and keeps one immutable revision for a winning optimistic revision', async () => {
  const document = await run((manager) =>
    defineDocument(manager, project, task, user, {
      kind: 'REFERENCE',
      name: 'Concurrent',
      description: '',
    }),
  );
  const outcomes = await Promise.allSettled([
    run((manager) =>
      reviseDocument(manager, project, document.id, user, {
        name: 'A',
        description: '',
        expectedRevision: 1,
      }),
    ),
    run((manager) =>
      reviseDocument(manager, project, document.id, user, {
        name: 'B',
        description: '',
        expectedRevision: 1,
      }),
    ),
  ]);
  expect(
    outcomes.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(
    outcomes.filter((result) => result.status === 'rejected'),
  ).toHaveLength(1);
  const history = await run((manager) =>
    documentHistory(manager, project, document.id, user, new DocumentListDto()),
  );
  expect(history.revisions).toHaveLength(2);
  expect(history.revisions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        documentId: document.id,
        projectId: project,
        authorUserId: user,
      }),
    ]),
  );
  const listed = await run((manager) =>
    listTaskDocuments(manager, project, task, user, new DocumentListDto()),
  );
  const current = listed.find((row) => row.document.id === document.id);
  expect(current?.document).toMatchObject({
    projectId: project,
    taskId: task,
    createdByUserId: user,
  });
  expect(current?.definition).toMatchObject({
    documentId: document.id,
    projectId: project,
    authorUserId: user,
  });
  expect(JSON.stringify(current)).not.toMatch(/pkid|passwordHash|tokenHash/);
});
