import 'reflect-metadata';
import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { taskSubmissionPayload } from '../src/tasks/controllers/creation/task-submission-payload.js';

it('preserves omitted nested edit fields while retaining explicit empty lists', async () => {
  const input = await taskSubmissionPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      task: { title: 'Changed', assigneeMembershipIds: [] },
    },
    false,
    true,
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
      taskSubmissionPayload({ idempotencyKey: randomUUID(), task }, false),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
  const created = await taskSubmissionPayload(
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
      taskSubmissionPayload(
        { idempotencyKey: randomUUID(), expectedRevision: 1, ...extra },
        false,
        true,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
});

it('allows nullable schedule boundaries to be cleared without defaulting other fields', async () => {
  const input = await taskSubmissionPayload(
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
    true,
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
  const parent = await taskSubmissionPayload(
    { idempotencyKey: randomUUID(), ...form },
    false,
  );
  const branch = await taskSubmissionPayload(
    { idempotencyKey: randomUUID(), ...form, branchFrom: source },
    false,
  );
  expect(branch.task).toEqual(parent.task);
  const edit = await taskSubmissionPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      ...form,
      branchFrom: source,
    },
    false,
    true,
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
    await expect(taskSubmissionPayload(form, false)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    await expect(
      taskSubmissionPayload({ ...form, expectedRevision: 1 }, false, true),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  }
});

it('accepts app user UUIDs and rejects mixed or numeric assignee identities', async () => {
  const userId = randomUUID();
  const create = await taskSubmissionPayload(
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
      taskSubmissionPayload({ idempotencyKey: randomUUID(), task }, false),
    ).rejects.toMatchObject({ status: 400 });
});
