import { describe, expect, it } from 'vitest';
import { calculateSchedule } from './calculate-schedule.js';
import type { IScheduleCalculationInput } from './types.js';

function chain(count: number): IScheduleCalculationInput {
  return {
    projectId: 'p',
    startDate: '2026-01-05',
    calendar: {
      timezone: 'Pacific/Auckland',
      workingWeekdays: [1, 2, 3, 4, 5],
      exceptions: [],
    },
    items: Array.from({ length: count }, (_, index) => ({
      id: `task-${index}`,
      kind: 'task',
      projectId: 'p',
      durationDays: 1,
    })),
    dependencies: Array.from(
      { length: Math.max(0, count - 1) },
      (_, index) => ({
        id: `edge-${index}`,
        predecessorId: `task-${index}`,
        successorId: `task-${index + 1}`,
        type: 'FS',
        lagDays: 0,
      }),
    ),
  };
}

describe('bounded scheduling workload', () => {
  it('calculates the 2,000-node supported chain within the synchronous CPU budget', () => {
    const start = performance.now();
    const result = calculateSchedule(chain(2000));
    expect(result.items).toHaveLength(2000);
    expect(result.items.every((item) => item.totalFloatDays === 0)).toBe(true);
    expect(performance.now() - start).toBeLessThan(2000);
  });
  it('rejects oversize graphs before calculation and out-of-horizon dates', () => {
    expect(() => calculateSchedule(chain(2001))).toThrow(
      'SCHEDULE_GRAPH_LIMIT',
    );
    const value = chain(1);
    value.items[0] = {
      id: 'task-0',
      kind: 'task',
      projectId: 'p',
      durationDays: 1,
      earliestStart: '2500-01-01',
    };
    expect(() => calculateSchedule(value)).toThrow('CALENDAR_HORIZON_EXCEEDED');
  });
  it('bounds dependency expansion for summary cross products', () => {
    const value = chain(0);
    value.items = [
      { id: 'a', kind: 'task', projectId: 'p', durationDays: 1 },
      { id: 'b', kind: 'task', projectId: 'p', durationDays: 1 },
      ...Array.from({ length: 300 }, (_, index) => ({
        id: `child-${index}`,
        kind: 'task' as const,
        projectId: 'p',
        durationDays: 1,
        parentTaskId: index < 150 ? 'a' : 'b',
      })),
    ];
    value.dependencies = [
      {
        id: 'gate',
        predecessorId: 'a',
        successorId: 'b',
        type: 'FS',
        lagDays: 0,
      },
    ];
    expect(() => calculateSchedule(value)).toThrow(
      'EXPANDED_SCHEDULE_GRAPH_LIMIT',
    );
  });
});
