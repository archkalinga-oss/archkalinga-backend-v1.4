import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import { expect, it } from 'vitest';
import {
  readTaskCreationPayload,
  readTaskEditPayload,
} from '../src/tasks/controllers/shared/task-form-payload.js';

it('preserves omitted nested edit fields while retaining explicit empty lists', async () => {
  const input = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      task: { title: 'Changed', assigneeMembershipIds: [] },
    },
    false,
  );
  expect(input).toEqual({
    idempotencyKey: input.idempotencyKey,
    expectedRevision: 1,
    task: { title: 'Changed', assigneeMembershipIds: [] },
  });
  expect(input.task).not.toHaveProperty('description');
  expect(input).not.toHaveProperty('checklists');
});

it('requires a title for creation and validates optional wizard UUIDs, dates and arrays', async () => {
  for (const task of [
    {},
    { title: 'Task', reporteeMembershipId: 4 },
    { title: 'Task', labelIds: [randomUUID(), 4] },
    { title: 'Task', manualStartDate: '2026-02-30' },
  ]) {
    await expect(
      readTaskCreationPayload({ idempotencyKey: randomUUID(), task }, false),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
  const created = await readTaskCreationPayload(
    { idempotencyKey: randomUUID(), task: { title: 'Minimal task' } },
    false,
  );
  expect(created.checklists).toEqual([]);
  expect(created.task.assigneeMembershipIds).toEqual([]);
});

it('rejects numeric identities and derived state in edit requests', async () => {
  for (const extra of [
    { branchFrom: { checklistItemId: 1, expectedRevision: 1 } },
    { task: { status: 'DONE' } },
    { task: { taskTypeId: 1 } },
    { taskDependencies: null },
    { task: null },
  ]) {
    await expect(
      readTaskEditPayload(
        { idempotencyKey: randomUUID(), expectedRevision: 1, ...extra },
        false,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
});

it('allows nullable schedule boundaries to be cleared without defaulting other fields', async () => {
  const input = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      task: {
        manualStartDate: null,
        manualFinishDate: null,
        earliestStartDate: null,
      },
    },
    false,
  );
  expect(input.task).toEqual({
    manualStartDate: null,
    manualFinishDate: null,
    earliestStartDate: null,
  });
});

it('accepts the same one-task form shape for root and branch creation and editing', async () => {
  const form = {
    task: { title: 'One task', labelIds: [], assigneeMembershipIds: [] },
    checklists: [
      { localId: 'work', title: 'Work', deliverables: [{ name: 'Evidence' }] },
    ],
    starterDocuments: [],
    dependencies: [],
    taskDependencies: [],
  };
  const source = { checklistItemId: randomUUID(), expectedRevision: 2 };
  const parent = await readTaskCreationPayload(
    { idempotencyKey: randomUUID(), ...form },
    false,
  );
  const branch = await readTaskCreationPayload(
    { idempotencyKey: randomUUID(), ...form, branchFrom: source },
    false,
  );
  expect(branch.task).toEqual(parent.task);
  const edit = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      ...form,
      branchFrom: source,
    },
    false,
  );
  expect(edit.branchFrom).toEqual(source);
});

it('rejects nested tasks, change requests, workflow decisions and calculated data at every form level', async () => {
  const forbidden = [
    { children: [{ title: 'Nested task' }] },
    { tasks: [{ title: 'Nested task' }] },
    { changeRequests: [{ title: 'Later change' }] },
    { task: { title: 'Task', childTasks: [] } },
    { task: { title: 'Task', progress: 100 } },
    { task: { title: 'Task', criticalPath: [] } },
    { task: { title: 'Task', changeRequests: [] } },
    {
      checklists: [
        { localId: 'work', title: 'Work', task: { title: 'Nested branch' } },
      ],
    },
    { checklists: [{ localId: 'work', title: 'Work', status: 'DONE' }] },
  ];
  for (const fields of forbidden) {
    const form = {
      idempotencyKey: randomUUID(),
      task: { title: 'Task' },
      ...fields,
    };
    await expect(readTaskCreationPayload(form, false)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    await expect(
      readTaskEditPayload({ ...form, expectedRevision: 1 }, false),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
});

it('accepts app user UUIDs and rejects mixed or numeric assignee identities', async () => {
  const userId = randomUUID();
  const create = await readTaskCreationPayload(
    {
      idempotencyKey: randomUUID(),
      task: { title: 'Task', assigneeUserIds: [userId] },
    },
    false,
  );
  expect(create.task.assigneeUserIds).toEqual([userId]);
  for (const task of [
    { title: 'Task', assigneeUserIds: [1] },
    { title: 'Task', assigneeUserIds: [userId], assigneeMembershipIds: [] },
  ])
    await expect(
      readTaskCreationPayload({ idempotencyKey: randomUUID(), task }, false),
    ).rejects.toMatchObject({ status: 400 });
});

it('keeps document, checklist and dependency omissions without copying creation defaults', async () => {
  const id = randomUUID();
  const input = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      starterDocuments: [{ id, expectedRevision: 1 }],
      checklists: [{ id, expectedRevision: 1 }],
      dependencies: [{ predecessor: 'first', successor: 'second', type: 'FS' }],
    },
    false,
  );
  expect(input).not.toHaveProperty('task');
  expect(input.starterDocuments?.[0]).not.toHaveProperty('description');
  expect(input.checklists?.[0]).not.toHaveProperty('description');
  expect(input.dependencies?.[0]).not.toHaveProperty('lagDays');
});
