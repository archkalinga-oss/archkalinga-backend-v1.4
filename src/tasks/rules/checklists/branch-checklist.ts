import { DomainError } from '../../../common/errors/domain-error.js';

/** A branch must replace its source work with executable child checklist work. */
export function assertBranchChecklist(items: readonly unknown[]): void {
  if (items.length === 0)
    throw new DomainError('BRANCH_CHECKLIST_REQUIRED', 400);
}
