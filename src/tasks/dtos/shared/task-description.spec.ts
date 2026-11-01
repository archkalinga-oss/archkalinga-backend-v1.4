import 'reflect-metadata';
import { expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { TaskSubmissionDetailsDto } from '../creation/task-submission.dto.js';
import {
  validTaskDescription,
  normalizeTaskDescription,
} from './task-description.js';

it('accepts plain and bounded rich descriptions with marks and default content', () => {
  expect(validTaskDescription('Plain')).toBe(true);
  expect(normalizeTaskDescription({ type: 'doc' })).toEqual({
    type: 'doc',
    content: [],
  });
  const description = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { align: 'left' },
        content: [{ type: 'text', text: 'Review', marks: [{ type: 'bold' }] }],
      },
    ],
  };
  expect(validTaskDescription(description)).toBe(true);
  expect(
    validateSync(
      plainToInstance(TaskSubmissionDetailsDto, {
        title: 'Task',
        description,
        idempotencyKey: 'valid-key',
      }),
    ),
  ).toHaveLength(0);
});

it.each([
  null,
  { type: 'paragraph', content: [] },
  { type: 'doc', statusId: 'forbidden' },
  { type: 'doc', content: [null] },
  { type: 'doc', content: [{ type: 'text' }] },
  { type: 'doc', content: [{ type: 'text', text: 'x', content: [] }] },
  { type: 'doc', content: [{ type: 'paragraph', text: 'x' }] },
  {
    type: 'doc',
    content: [{ type: 'text', text: 'x', marks: [{ type: '' }] }],
  },
  { type: 'doc', content: [{ type: 'text', text: 'x'.repeat(20000) }] },
])('rejects malformed description %#', (value) => {
  expect(validTaskDescription(value)).toBe(false);
});

it('bounds rich document depth and node count', () => {
  let node: { type: string; content: unknown[] } = { type: 'p', content: [] };
  for (let depth = 0; depth < 21; depth++)
    node = { type: 'blockquote', content: [node] };
  expect(validTaskDescription({ type: 'doc', content: [node] })).toBe(false);
  expect(
    validTaskDescription({
      type: 'doc',
      content: Array.from({ length: 1001 }, () => ({ type: 'p' })),
    }),
  ).toBe(false);
});

it('retains arbitrary JSON attributes without applying the content-node depth limit to them', () => {
  let nested: Record<string, unknown> = { value: 'allowed' };
  for (let depth = 0; depth < 40; depth++) nested = { nested };
  expect(
    validTaskDescription({ type: 'doc', attrs: nested, content: [] }),
  ).toBe(true);
});
