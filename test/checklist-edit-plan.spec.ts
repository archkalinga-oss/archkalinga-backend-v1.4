import { expect, it } from 'vitest';
import { planChecklistChanges } from '../src/tasks/rules/checklists/plan-checklist-changes.js';

const existing = [
  { id: 'a', deletedAt: null },
  { id: 'removed-earlier', deletedAt: new Date('2026-01-01') },
  { id: 'b', deletedAt: null },
];

it('preserves existing board ranks when a form retains active entries in the same order', () => {
  expect(planChecklistChanges(existing, [{ id: 'a' }, { id: 'b' }])).toEqual({
    removedIds: [],
    preserveRanks: true,
  });
});

it('plans explicit replacement without deleting historical entries or mutating inputs', () => {
  const before = structuredClone(existing);
  expect(
    planChecklistChanges(existing, [{ id: 'b' }, { localId: 'new' }]),
  ).toEqual({ removedIds: ['a'], preserveRanks: false });
  expect(existing).toEqual(before);
  expect(planChecklistChanges(existing, [])).toEqual({
    removedIds: ['a', 'b'],
    preserveRanks: false,
  });
});

it('recognizes a reorder independently from removals', () => {
  expect(planChecklistChanges(existing, [{ id: 'b' }, { id: 'a' }])).toEqual({
    removedIds: [],
    preserveRanks: false,
  });
});

it('rejects duplicate persisted identities and colliding local references', () => {
  for (const items of [
    [{ id: 'a' }, { id: 'a' }],
    [{ id: 'a' }, { localId: 'a' }],
  ])
    expect(() => planChecklistChanges(existing, items)).toThrow(
      'DUPLICATE_LOCAL_ID',
    );
});
