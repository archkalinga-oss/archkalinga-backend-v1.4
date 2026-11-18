import { DomainError } from '../../../common/errors/domain-error.js';

/** Input requirements supplement eligibility; they do not change workflow authority. */
export function checklistActionRequiredFields(action: string): string[] {
  return action === 'REOPEN' ? ['note'] : [];
}

export function validateChecklistActionInput(input: {
  action: string;
  note?: string;
}): void {
  if (
    checklistActionRequiredFields(input.action).includes('note') &&
    !input.note?.trim()
  )
    throw new DomainError('REOPEN_REASON_REQUIRED', 400);
}
