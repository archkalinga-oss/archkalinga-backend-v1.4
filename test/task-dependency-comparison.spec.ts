import { expect, it } from 'vitest';
import {
  sameChecklistDependencies,
  sameTaskDependencies,
} from '../src/tasks/rules/tasks/same-dependencies.js';

const first = { predecessor: 'a', successor: 'b', type: 'FS', lagDays: 0 };

const second = { predecessor: 'b', successor: 'c', type: 'SS', lagDays: 2 };

it('compares named dependency facts independent of collection and object-key order without mutation', () => {
  const left = [first, second];
  const right = [
    { lagDays: 2, type: 'SS', successor: 'c', predecessor: 'b' },
    { type: 'FS', predecessor: 'a', successor: 'b' },
  ];
  const before = structuredClone({ left, right });
  expect(sameChecklistDependencies(left, right)).toBe(true);
  expect({ left, right }).toEqual(before);
});

it('detects changes to every checklist dependency fact and preserves duplicate counts', () => {
  for (const patch of [
    { predecessor: 'x' },
    { successor: 'x' },
    { type: 'FF' },
    { lagDays: 1 },
  ])
    expect(sameChecklistDependencies([first], [{ ...first, ...patch }])).toBe(
      false,
    );
  expect(sameChecklistDependencies([first, first], [first])).toBe(false);
  expect(sameChecklistDependencies([], [])).toBe(true);
});

it('compares task predecessors with the same zero-lag and multiplicity semantics', () => {
  const edge = { predecessorTaskId: 'task', type: 'FF', lagDays: 0 };
  expect(
    sameTaskDependencies([edge], [{ type: 'FF', predecessorTaskId: 'task' }]),
  ).toBe(true);
  for (const patch of [
    { predecessorTaskId: 'other' },
    { type: 'FS' },
    { lagDays: -1 },
  ])
    expect(sameTaskDependencies([edge], [{ ...edge, ...patch }])).toBe(false);
  expect(sameTaskDependencies([edge, edge], [edge])).toBe(false);
});
