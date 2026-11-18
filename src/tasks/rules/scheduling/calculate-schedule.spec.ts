import { describe, expect, it } from 'vitest';
import { calculateSchedule } from './calculate-schedule.js';
import type {
  IScheduleCalculationInput,
  IScheduleDependency,
  IScheduleTarget,
} from './types.js';

function task(
  id: string,
  durationDays = 1,
  other: Partial<IScheduleTarget> = {},
): IScheduleTarget {
  return { id, kind: 'task', projectId: 'p', durationDays, ...other };
}

function input(
  items: IScheduleTarget[],
  dependencies: IScheduleDependency[] = [],
): IScheduleCalculationInput {
  return {
    projectId: 'p',
    startDate: '2026-10-19',
    calendar: {
      timezone: 'Africa/Kigali',
      workingWeekdays: [1, 2, 3, 4, 5],
      exceptions: [],
    },
    items,
    dependencies,
  };
}

function dependency(
  type: IScheduleDependency['type'],
  lagDays = 0,
  predecessorId = 'a',
  successorId = 'b',
): IScheduleDependency {
  return {
    id: `${predecessorId}-${successorId}-${type}`,
    predecessorId,
    successorId,
    type,
    lagDays,
  };
}

function resultFor(value: IScheduleCalculationInput, id: string) {
  const output = calculateSchedule(value).items.find((item) => item.id === id);
  if (!output) throw new Error(`Missing output ${id}`);
  return output;
}

describe('working-day CPM', () => {
  it.each([
    ['FS', 0, '2026-10-22'],
    ['SS', 0, '2026-10-19'],
    ['FF', 0, '2026-10-20'],
    ['SF', 3, '2026-10-20'],
    ['FS', -1, '2026-10-21'],
    ['SS', 2, '2026-10-21'],
  ] as const)('enforces %s with lag %i', (type, lag, expected) => {
    const value = input([task('a', 3), task('b', 2)], [dependency(type, lag)]);
    expect(resultFor(value, 'b').earlyStart).toBe(expected);
    expect(resultFor(value, 'b').drivingDependencyIds).toEqual([`a-b-${type}`]);
  });

  it('calculates backward pass, floats, critical path and driving explanations', () => {
    const value = input(
      [task('a', 2), task('b', 3), task('c', 1), task('d', 1)],
      [
        dependency('FS', 0, 'a', 'b'),
        dependency('FS', 0, 'a', 'c'),
        dependency('FS', 0, 'b', 'd'),
        dependency('FS', 0, 'c', 'd'),
      ],
    );
    expect(resultFor(value, 'c')).toMatchObject({
      totalFloatDays: 2,
      freeFloatDays: 2,
      critical: false,
      earlyStart: '2026-10-21',
      lateStart: '2026-10-23',
    });
    expect(resultFor(value, 'd')).toMatchObject({
      critical: true,
      drivingDependencyIds: ['b-d-FS'],
      earlyStart: '2026-10-26',
    });
    expect(calculateSchedule(value).projectFinish).toBe('2026-10-27');
  });

  it('exposes a missed project deadline as negative total float without rewriting early dates', () => {
    const value = input([task('a', 3), task('b', 2)], [dependency('FS')]);
    value.requiredFinishDate = '2026-10-22';
    expect(resultFor(value, 'a')).toMatchObject({
      earlyStart: '2026-10-19',
      totalFloatDays: -2,
      freeFloatDays: 0,
      critical: true,
    });
    expect(resultFor(value, 'b').earlyFinish).toBe('2026-10-26');
  });

  it('honors holidays, working weekends and daylight-saving date-only arithmetic', () => {
    const value = input([task('a', 3)]);
    value.startDate = '2026-10-30';
    value.calendar.timezone = 'America/New_York';
    value.calendar.exceptions = [
      { date: '2026-10-31', working: true },
      { date: '2026-11-02', working: false },
    ];
    expect(resultFor(value, 'a')).toMatchObject({
      earlyStart: '2026-10-30',
      earlyFinish: '2026-11-04',
    });
  });

  it('normalizes an earliest-start holiday forward and respects project start', () => {
    const value = input([
      task('a', 1, { earliestStart: '2026-10-25' }),
      task('b', 1, { earliestStart: '2020-01-01' }),
    ]);
    expect(resultFor(value, 'a').earlyStart).toBe('2026-10-26');
    expect(resultFor(value, 'b').earlyStart).toBe('2026-10-19');
  });

  it('enforces exact manual dates and rejects incompatible dependencies', () => {
    const value = input(
      [task('a', 2), task('b', 2, { manualFinish: '2026-10-26' })],
      [dependency('FS')],
    );
    expect(resultFor(value, 'b')).toMatchObject({
      earlyStart: '2026-10-22',
      earlyFinish: '2026-10-26',
      totalFloatDays: 0,
    });
    value.items[1] = task('b', 2, { manualStart: '2026-10-19' });
    expect(() => calculateSchedule(value)).toThrow('MANUAL_START_CONFLICT');
    value.items[1] = task('b', 2, {
      manualStart: '2026-10-22',
      manualFinish: '2026-10-23',
    });
    expect(() => calculateSchedule(value)).toThrow('MANUAL_FINISH_CONFLICT');
  });

  it('rolls task and checklist work into parent envelopes without source double counting', () => {
    const value = input(
      [
        task('parent', 99, { earliestStart: '2026-10-20' }),
        task('source', 50, {
          kind: 'checklist',
          parentTaskId: 'parent',
          branchedToTaskId: 'child',
        }),
        task('child', 2, { parentTaskId: 'parent' }),
        task('flat', 1, { kind: 'checklist', parentTaskId: 'parent' }),
        task('next'),
      ],
      [dependency('FS', 0, 'source', 'next')],
    );
    expect(resultFor(value, 'parent')).toMatchObject({
      earlyStart: '2026-10-20',
      earlyFinish: '2026-10-22',
    });
    expect(resultFor(value, 'source').earlyFinish).toBe(
      resultFor(value, 'child').earlyFinish,
    );
    expect(resultFor(value, 'next').earlyStart).toBe('2026-10-22');
  });

  it('applies summary FS gates to all descendants', () => {
    const value = input(
      [
        task('a'),
        task('a1', 3, { parentTaskId: 'a' }),
        task('a2', 1, { parentTaskId: 'a' }),
        task('b'),
        task('b1', 1, { parentTaskId: 'b' }),
      ],
      [dependency('FS')],
    );
    expect(resultFor(value, 'b1').earlyStart).toBe('2026-10-22');
  });

  it('uses actual earliest summary start for SS rather than latest descendant start', () => {
    const value = input(
      [
        task('a'),
        task('a1', 1, { parentTaskId: 'a' }),
        task('a2', 1, { parentTaskId: 'a', earliestStart: '2026-10-23' }),
        task('b'),
      ],
      [dependency('SS')],
    );
    expect(resultFor(value, 'b').earlyStart).toBe('2026-10-19');
  });

  it('enforces summary FF on a deterministic finish witness without delaying every child', () => {
    const value = input(
      [
        task('a', 5),
        task('b'),
        task('b1', 2, { parentTaskId: 'b' }),
        task('b2', 1, { parentTaskId: 'b' }),
      ],
      [dependency('FF')],
    );
    expect(resultFor(value, 'b').earlyFinish).toBe('2026-10-26');
    expect(resultFor(value, 'b1').earlyStart).toBe('2026-10-22');
    expect(resultFor(value, 'b2').earlyStart).toBe('2026-10-19');
  });

  it('enforces SF using earliest predecessor start and successor finish witness', () => {
    const value = input(
      [
        task('a', 1, { earliestStart: '2026-10-23' }),
        task('b'),
        task('b1', 2, { parentTaskId: 'b' }),
        task('b2', 1, { parentTaskId: 'b' }),
      ],
      [dependency('SF')],
    );
    expect(resultFor(value, 'b').earlyFinish).toBe('2026-10-23');
    expect(resultFor(value, 'b2').earlyStart).toBe('2026-10-19');
  });

  it('rejects an impossible summary manual finish instead of ignoring it', () => {
    const value = input([
      task('a', 1, { manualFinish: '2026-10-20' }),
      task('child', 3, { parentTaskId: 'a' }),
    ]);
    expect(() => calculateSchedule(value)).toThrow('MANUAL_FINISH_CONFLICT');
  });

  it('rejects dependency and hierarchy cycles regardless of edge weight', () => {
    expect(() =>
      calculateSchedule(
        input(
          [task('a'), task('b')],
          [dependency('SS'), dependency('SS', -2, 'b', 'a')],
        ),
      ),
    ).toThrow('SCHEDULE_DEPENDENCY_CYCLE');
    expect(() =>
      calculateSchedule(
        input([
          task('a', 1, { parentTaskId: 'b' }),
          task('b', 1, { parentTaskId: 'a' }),
        ]),
      ),
    ).toThrow('SCHEDULE_HIERARCHY_CYCLE');
  });

  it('rejects duplicate normalized edges and source-child self dependencies', () => {
    const items = [
      task('parent'),
      task('source', 1, {
        kind: 'checklist',
        parentTaskId: 'parent',
        branchedToTaskId: 'child',
      }),
      task('child', 1, { parentTaskId: 'parent' }),
      task('next'),
    ];
    expect(() =>
      calculateSchedule(
        input(items, [
          dependency('FS', 0, 'source', 'next'),
          dependency('FS', 0, 'child', 'next'),
        ]),
      ),
    ).toThrow('DUPLICATE_DEPENDENCY');
    expect(() =>
      calculateSchedule(input(items, [dependency('FS', 0, 'source', 'child')])),
    ).toThrow('SELF_DEPENDENCY');
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'rejects invalid duration %s',
    (duration) => {
      expect(() => calculateSchedule(input([task('a', duration)]))).toThrow(
        'INVALID_DURATION',
      );
    },
  );

  it('validates calendar dates, timezone, scope and references', () => {
    const value = input([task('a')]);
    value.startDate = '2026-02-30';
    expect(() => calculateSchedule(value)).toThrow('INVALID_CALENDAR_DATE');
    value.startDate = '2026-10-19';
    value.calendar.timezone = 'Not/A_Timezone';
    expect(() => calculateSchedule(value)).toThrow('INVALID_TIMEZONE');
    expect(() =>
      calculateSchedule(input([task('a', 1, { projectId: 'another' })])),
    ).toThrow('CROSS_PROJECT_SCHEDULE_ITEM');
    expect(() =>
      calculateSchedule(input([task('a')], [dependency('FS')])),
    ).toThrow('INVALID_DEPENDENCY_REFERENCE');
  });

  it('rejects date arithmetic outside the four-digit ISO date range', () => {
    const value = input([task('a', 2)]);
    value.startDate = '9999-12-31';
    expect(() => calculateSchedule(value)).toThrow('CALENDAR_HORIZON_EXCEEDED');
    expect(() =>
      calculateSchedule(input([task('orphan', 1, { kind: 'checklist' })])),
    ).toThrow('CHECKLIST_TASK_REQUIRED');
  });

  it('is deterministic without mutating retained run inputs', () => {
    const value = input([task('a'), task('b')], [dependency('FS')]);
    const snapshot = JSON.stringify(value);
    expect(calculateSchedule(value)).toEqual(calculateSchedule(value));
    expect(JSON.stringify(value)).toBe(snapshot);
    expect(calculateSchedule(input([])).items).toEqual([]);
  });
});

it('projects nested branch dates, float and criticality from executable leaves after recalculation', () => {
  const value = input(
    [
      task('root', 99),
      task('source', 80, {
        kind: 'checklist',
        parentTaskId: 'root',
        branchedToTaskId: 'child',
      }),
      task('child', 70, { parentTaskId: 'root' }),
      task('nested-source', 60, {
        kind: 'checklist',
        parentTaskId: 'child',
        branchedToTaskId: 'grandchild',
      }),
      task('grandchild', 50, { parentTaskId: 'child' }),
      task('short', 1, { kind: 'checklist', parentTaskId: 'grandchild' }),
      task('late-critical', 3, {
        kind: 'checklist',
        parentTaskId: 'grandchild',
      }),
      task('driver', 5),
    ],
    [dependency('FS', 0, 'driver', 'late-critical')],
  );
  const first = calculateSchedule(value);
  const leaf = first.items.find((item) => item.id === 'late-critical')!;
  expect(leaf).toMatchObject({ critical: true, totalFloatDays: 0 });
  expect(first.items.find((item) => item.id === 'short')).toMatchObject({
    critical: false,
    totalFloatDays: 7,
  });
  for (const id of ['source', 'nested-source', 'child', 'grandchild', 'root']) {
    expect(first.items.find((item) => item.id === id)).toMatchObject({
      earlyStart: '2026-10-19',
      earlyFinish: leaf.earlyFinish,
      totalFloatDays: 0,
      critical: true,
      drivingDependencyIds: [value.dependencies[0]!.id],
    });
  }
  value.items.find((item) => item.id === 'late-critical')!.durationDays = 6;
  const changed = calculateSchedule(value);
  expect(changed.projectFinish).not.toBe(first.projectFinish);
  for (const id of ['source', 'nested-source', 'child', 'grandchild', 'root'])
    expect(changed.items.find((item) => item.id === id)).toMatchObject({
      earlyFinish: changed.projectFinish,
      totalFloatDays: 0,
      critical: true,
    });
  value.dependencies = [];
  value.items.find((item) => item.id === 'late-critical')!.durationDays = 1;
  const detached = calculateSchedule(value);
  for (const id of ['source', 'nested-source', 'child', 'grandchild', 'root'])
    expect(detached.items.find((item) => item.id === id)).toMatchObject({
      critical: false,
      totalFloatDays: 4,
      drivingDependencyIds: [],
    });
  const negative = calculateSchedule({
    ...value,
    requiredFinishDate: '2026-10-19',
  });
  expect(negative.items.find((item) => item.id === 'source')).toMatchObject({
    critical: true,
    totalFloatDays: -1,
  });
});

it('resolves dependencies on nested branch sources to leaf work without extra duration', () => {
  const value = input(
    [
      task('root'),
      task('source', 100, {
        kind: 'checklist',
        parentTaskId: 'root',
        branchedToTaskId: 'child',
      }),
      task('child', 100, { parentTaskId: 'root' }),
      task('nested', 100, {
        kind: 'checklist',
        parentTaskId: 'child',
        branchedToTaskId: 'grandchild',
      }),
      task('grandchild', 100, { parentTaskId: 'child' }),
      task('leaf', 3, { kind: 'checklist', parentTaskId: 'grandchild' }),
      task('before', 2),
      task('after', 1),
    ],
    [
      dependency('FS', 0, 'before', 'source'),
      dependency('FS', 0, 'nested', 'after'),
    ],
  );
  const result = calculateSchedule(value);
  expect(result.projectFinish).toBe('2026-10-27');
  for (const id of ['source', 'nested', 'child', 'grandchild', 'leaf'])
    expect(result.items.find((item) => item.id === id)).toMatchObject({
      earlyStart: '2026-10-21',
      earlyFinish: '2026-10-26',
      totalFloatDays: 0,
      critical: true,
    });
});
