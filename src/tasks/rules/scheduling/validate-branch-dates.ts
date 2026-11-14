import { DomainError } from '../../../common/errors/domain-error.js';

/** Parent date limits are inclusive working-calendar boundaries. */
export function assertBranchDates(
  dates: readonly (string | null)[],
  window: { start: string | null; finish: string | null },
): void {
  if (
    dates.some(
      (date) =>
        date !== null &&
        ((window.start !== null && date < window.start) ||
          (window.finish !== null && date > window.finish)),
    )
  )
    throw new DomainError('BRANCH_DATES_OUTSIDE_PARENT', 400);
}
