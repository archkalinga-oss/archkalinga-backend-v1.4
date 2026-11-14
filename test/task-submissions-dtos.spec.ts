import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { expect, it } from 'vitest';
import { TaskSubmissionDto } from '../src/tasks/dtos/tasks/task-submission.dto.js';
import { validateTaskSubmission } from '../src/tasks/rules/tasks/validate-task-submission.js';
import { readTaskSubmissionLimits } from '../src/tasks/services/shared/read-task-submission-limits.js';

const parse = (value: unknown) => plainToInstance(TaskSubmissionDto, value);

it('requires the nested task-submission task and rejects extra nested state and reportee fields', async () => {
  for (const value of [
    { idempotencyKey: 'valid-key' },
    { idempotencyKey: 'valid-key', task: { title: 'Task', status: 'DONE' } },
    {
      idempotencyKey: 'valid-key',
      task: {
        title: 'Task',
        reporteeUserId: 'c45e09dd-6eeb-4d87-9924-89e59bbdc595',
      },
    },
  ])
    expect(
      await validate(parse(value), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    ).not.toEqual([]);
  const valid = parse({
    idempotencyKey: 'valid-key',
    task: { title: ' Task ' },
    checklists: [
      { localId: 'one', title: 'Work', deliverables: [{ name: 'Definition' }] },
    ],
  });
  expect(
    await validate(valid, { whitelist: true, forbidNonWhitelisted: true }),
  ).toEqual([]);
  expect(valid.task.title).toBe('Task');
  expect(valid.checklists[0]?.deliverables[0]?.description).toBe('');
});

it('validates file references, cycles, duplicated local identities and mode-specific source fields', () => {
  const base = {
    idempotencyKey: 'valid-key',
    task: { title: 'Task' },
    checklists: [
      { localId: 'one', title: 'Work' },
      { localId: 'two', title: 'Other' },
    ],
  };
  expect(() =>
    validateTaskSubmission(
      parse({
        ...base,
        checklists: [
          { localId: 'one', title: 'A' },
          { localId: 'one', title: 'B' },
        ],
      }),
      [],
      readTaskSubmissionLimits(),
    ),
  ).toThrow('DUPLICATE_LOCAL_ID');
  expect(() =>
    validateTaskSubmission(
      parse({
        ...base,
        dependencies: [
          { predecessor: 'one', successor: 'two', type: 'FS' },
          { predecessor: 'two', successor: 'one', type: 'SS' },
        ],
      }),
      [],
      readTaskSubmissionLimits(),
    ),
  ).toThrow('DEPENDENCY_CYCLE');
  expect(() =>
    validateTaskSubmission(
      parse({
        ...base,
        starterDocuments: [{ mode: 'UPLOAD', name: 'File', fileKey: 'file' }],
      }),
      [],
      readTaskSubmissionLimits(),
    ),
  ).toThrow('FILE_PART_MISMATCH');
  expect(() =>
    validateTaskSubmission(
      parse({
        ...base,
        starterDocuments: [
          {
            mode: 'UPLOAD',
            name: 'File',
            fileKey: 'file',
            sourceAttachmentId: 'c45e09dd-6eeb-4d87-9924-89e59bbdc595',
          },
        ],
      }),
      [],
      readTaskSubmissionLimits(),
    ),
  ).toThrow('INVALID_DOCUMENT_SOURCE');
});

it.each([
  { task: { title: 'Task', durationDays: 1.5 } },
  {
    checklists: [{ localId: 'a', title: 'Work', durationDays: 1.5 }],
  },
  {
    dependencies: [
      { predecessor: 'a', successor: 'b', type: 'FS', lagDays: 0.5 },
    ],
  },
  {
    taskDependencies: [
      {
        predecessorTaskId: 'c45e09dd-6eeb-4d87-9924-89e59bbdc595',
        type: 'FS',
        lagDays: 0.5,
      },
    ],
  },
])(
  'rejects fractional scheduling values at DTO and domain boundaries: %j',
  async (changes) => {
    const input = parse({
      idempotencyKey: 'integer-check',
      task: { title: 'Task' },
      checklists: [
        { localId: 'a', title: 'First' },
        { localId: 'b', title: 'Second' },
      ],
      ...changes,
    });
    expect(await validate(input)).not.toEqual([]);
    expect(() =>
      validateTaskSubmission(input, [], readTaskSubmissionLimits()),
    ).toThrow();
  },
);

it('accepts positive integer durations and negative integer dependency lags', async () => {
  const input = parse({
    idempotencyKey: 'integer-check',
    task: { title: 'Task', durationDays: 1 },
    checklists: [
      { localId: 'a', title: 'First' },
      { localId: 'b', title: 'Second' },
    ],
    dependencies: [
      { predecessor: 'a', successor: 'b', type: 'FS', lagDays: -1 },
    ],
  });
  expect(await validate(input)).toEqual([]);
  expect(() =>
    validateTaskSubmission(input, [], readTaskSubmissionLimits()),
  ).not.toThrow();
});
