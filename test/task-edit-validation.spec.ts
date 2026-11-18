import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import { expect, it } from 'vitest';
import { readTaskEditPayload } from '../src/tasks/controllers/shared/task-form-payload.js';
import { validateTaskSubmissionEdit } from '../src/tasks/rules/tasks/validate-task-submission-edit.js';
import { readTaskSubmissionLimits } from '../src/tasks/services/shared/read-task-submission-limits.js';

it('validates an omitted task and retained document without inventing task or checklist values', async () => {
  const patch = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      starterDocuments: [{ id: randomUUID(), expectedRevision: 1 }],
    },
    false,
  );
  const before = JSON.stringify(patch);
  expect(
    validateTaskSubmissionEdit(patch, [], readTaskSubmissionLimits()),
  ).toEqual([]);
  expect(JSON.stringify(patch)).toBe(before);
  expect(patch).not.toHaveProperty('task');
  expect(patch).not.toHaveProperty('checklists');
});

it('validates dependency cycles and local ownership without changing omitted lag values', async () => {
  const patch = await readTaskEditPayload(
    {
      idempotencyKey: randomUUID(),
      expectedRevision: 1,
      dependencies: [
        { predecessor: 'a', successor: 'b', type: 'FS' },
        { predecessor: 'b', successor: 'a', type: 'FS' },
      ],
    },
    false,
  );
  expect(() =>
    validateTaskSubmissionEdit(patch, [], readTaskSubmissionLimits()),
  ).toThrow('DEPENDENCY_CYCLE');
  expect(patch.dependencies?.[0]).not.toHaveProperty('lagDays');
  patch.dependencies?.pop();
  patch.checklists = [];
  expect(() =>
    validateTaskSubmissionEdit(patch, [], readTaskSubmissionLimits()),
  ).toThrow('UNKNOWN_LOCAL_ID');
});

it('rejects unmatched uploads before staging and hashes only explicitly requested files', async () => {
  const patch = await readTaskEditPayload(
    { idempotencyKey: randomUUID(), expectedRevision: 1 },
    false,
  );
  const upload = {
    fileKey: 'file',
    name: 'test.txt',
    contentType: 'text/plain',
    bytes: Buffer.from('data'),
  };
  expect(() =>
    validateTaskSubmissionEdit(patch, [upload], readTaskSubmissionLimits()),
  ).toThrow('FILE_PART_MISMATCH');
  patch.starterDocuments = [
    { mode: 'UPLOAD', fileKey: 'file', name: 'Starter' },
  ];
  expect(
    validateTaskSubmissionEdit(patch, [upload], readTaskSubmissionLimits()),
  ).toMatchObject([{ fileKey: 'file', byteSize: 4 }]);
});

it('preserves the previous edit byte-limit boundary while validation consumes the real patch', async () => {
  const { measureTaskEdit } =
    await import('../src/tasks/rules/tasks/measure-task-edit.js');
  const { plainToInstance } = await import('class-transformer');
  const { TaskSubmissionDto } =
    await import('../src/tasks/dtos/tasks/task-submission.dto.js');
  const cases = [
    {},
    { task: { title: 'Changed', description: 'unicode é' }, checklists: [] },
    { dependencies: [{ predecessor: 'a', successor: 'b', type: 'FS' }] },
    {
      checklists: [
        {
          id: randomUUID(),
          expectedRevision: 1,
          deliverables: [{ name: 'Evidence' }],
        },
      ],
    },
    {
      starterDocuments: [
        {
          mode: 'FROM_DELIVERABLE',
          sourceAttachmentId: randomUUID(),
          name: 'Source',
        },
      ],
    },
  ];
  for (const fields of cases) {
    const patch = await readTaskEditPayload(
      { idempotencyKey: randomUUID(), expectedRevision: 1, ...fields },
      false,
    );
    // Test-only characterization of the retired normalization, including its defaults.
    const checklists =
      patch.checklists ??
      [
        ...new Set(
          (patch.dependencies ?? []).flatMap((edge) => [
            edge.predecessor,
            edge.successor,
          ]),
        ),
      ].map((localId) => ({ localId, title: localId }));
    const previous = plainToInstance(TaskSubmissionDto, {
      idempotencyKey: patch.idempotencyKey,
      task: { title: 'Edit task', parentTaskId: null, ...patch.task },
      checklists: checklists.map((item) => ({
        ...item,
        localId: item.localId ?? ('id' in item ? item.id : undefined),
      })),
      dependencies: patch.dependencies ?? [],
      taskDependencies: patch.taskDependencies ?? [],
      starterDocuments: (patch.starterDocuments ?? []).filter(
        (document) => document.mode !== undefined,
      ),
    });
    expect(measureTaskEdit(patch)).toBe(
      Buffer.byteLength(JSON.stringify(previous)),
    );
  }
});
