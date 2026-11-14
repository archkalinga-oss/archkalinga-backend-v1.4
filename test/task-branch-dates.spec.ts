import { expect, it } from 'vitest';
import { assertBranchDates } from '../src/tasks/rules/scheduling/validate-branch-dates.js';

it('allows inclusive parent boundaries and omitted branch dates', () => {
  expect(() =>
    assertBranchDates(['2026-11-09', '2026-12-31', null], {
      start: '2026-11-09',
      finish: '2026-12-31',
    }),
  ).not.toThrow();
});

it('rejects any explicit or calculated branch date outside either parent boundary', () => {
  for (const date of ['2026-11-08', '2027-01-01'])
    expect(() =>
      assertBranchDates([date], { start: '2026-11-09', finish: '2026-12-31' }),
    ).toThrow('BRANCH_DATES_OUTSIDE_PARENT');
});

it('enforces whichever parent boundaries exist', () => {
  expect(() =>
    assertBranchDates(['2026-11-08'], { start: '2026-11-09', finish: null }),
  ).toThrow('BRANCH_DATES_OUTSIDE_PARENT');
  expect(() =>
    assertBranchDates(['2026-11-10'], { start: null, finish: '2026-11-09' }),
  ).toThrow('BRANCH_DATES_OUTSIDE_PARENT');
});
