import { describe, expect, it } from 'vitest';
import type { ChecklistStage } from '../checklists/checklist-transitions.js';
import {
  computeProjectProgress,
  displayPercent,
  type IChecklistProgressInput,
} from './progress-rollup.js';

const entry = (
  id: string,
  taskId: string,
  stage: ChecklistStage,
): IChecklistProgressInput => ({
  id,
  taskId,
  stage,
  branchedTaskId: null,
});

describe('recursive work projections', () => {
  it('uses equal immediate units, counts branches once, and averages roots only', () => {
    const result = computeProjectProgress(
      [
        { id: 'root', parentId: null },
        { id: 'a', parentId: 'root' },
        { id: 'b', parentId: 'root' },
        { id: 'empty', parentId: null },
      ],
      [
        entry('a1', 'a', 'DONE'),
        entry('a2', 'a', 'IN_PROGRESS'),
        entry('b1', 'b', 'DONE'),
        { id: 'branch', taskId: 'root', stage: null, branchedTaskId: 'a' },
      ],
    );
    expect(result.tasks.get('root')).toEqual({
      stage: 'IN_PROGRESS',
      percent: 75,
    });
    expect(result.projectPercent).toBe(37.5);
    expect(result.tasks.get('empty')).toEqual({ stage: 'TODO', percent: 0 });
  });
  it('includes hidden Todo work in full input and lowers previously completed ancestors on reopen', () => {
    const tasks = [
      { id: 'root', parentId: null },
      { id: 'hidden', parentId: 'root' },
    ];
    const complete = computeProjectProgress(tasks, [
      entry('visible', 'root', 'DONE'),
      entry('hidden', 'hidden', 'DONE'),
    ]);
    expect(complete.tasks.get('root')?.stage).toBe('DONE');
    const reopened = computeProjectProgress(tasks, [
      entry('visible', 'root', 'DONE'),
      entry('hidden', 'hidden', 'IN_PROGRESS'),
    ]);
    expect(reopened.tasks.get('root')).toEqual({
      stage: 'IN_PROGRESS',
      percent: 50,
    });
    const todo = computeProjectProgress(tasks, [
      entry('visible', 'root', 'DONE'),
      entry('hidden', 'hidden', 'TODO'),
    ]);
    expect(todo.tasks.get('root')?.stage).toBe('TODO');
  });
  it('does not round at intermediate levels', () => {
    const result = computeProjectProgress(
      [
        { id: 'root', parentId: null },
        { id: 'child', parentId: 'root' },
      ],
      [
        entry('own', 'root', 'DONE'),
        entry('a', 'child', 'DONE'),
        entry('b', 'child', 'TODO'),
        entry('c', 'child', 'TODO'),
      ],
    );
    expect(result.projectPercent).toBeCloseTo(66.6666666667);
    expect(displayPercent(result.projectPercent)).toBe(67);
  });
  it('supports deep arbitrary nesting without recursive call-stack overflow', () => {
    const tasks = Array.from({ length: 10000 }, (_, index) => ({
      id: String(index),
      parentId: index === 0 ? null : String(index - 1),
    }));
    const result = computeProjectProgress(tasks, [
      entry('leaf', '9999', 'DONE'),
    ]);
    expect(result.tasks.get('0')).toEqual({ stage: 'DONE', percent: 100 });
  });
  it('returns zero for an empty project and detects malformed hierarchy/branch references', () => {
    expect(computeProjectProgress([], []).projectPercent).toBe(0);
    expect(() =>
      computeProjectProgress(
        [
          { id: 'a', parentId: 'b' },
          { id: 'b', parentId: 'a' },
        ],
        [],
      ),
    ).toThrow('HIERARCHY_CYCLE');
    expect(() =>
      computeProjectProgress([{ id: 'a', parentId: 'absent' }], []),
    ).toThrow('PARENT_NOT_FOUND');
    expect(() =>
      computeProjectProgress(
        [{ id: 'a', parentId: null }],
        [{ id: 'i', taskId: 'a', stage: null, branchedTaskId: 'absent' }],
      ),
    ).toThrow('INVALID_BRANCH_LINK');
  });
});

it('propagates executable transitions through multiple branch levels without counting sources', () => {
  const tasks = [
    { id: 'root', parentId: null },
    { id: 'child', parentId: 'root' },
    { id: 'grandchild', parentId: 'child' },
  ];
  for (const stage of ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const) {
    const result = computeProjectProgress(tasks, [
      { id: 'source', taskId: 'root', stage: null, branchedTaskId: 'child' },
      {
        id: 'nested',
        taskId: 'child',
        stage: null,
        branchedTaskId: 'grandchild',
      },
      entry('leaf', 'grandchild', stage),
    ]);
    for (const id of ['root', 'child', 'grandchild'])
      expect(result.tasks.get(id)).toEqual({
        stage,
        percent: stage === 'DONE' ? 100 : 0,
      });
    expect(result.projectPercent).toBe(stage === 'DONE' ? 100 : 0);
  }
});
