import { createMachine, getNextSnapshot } from 'xstate';
import { DomainError } from '../../../common/errors/domain-error.js';

const assignment = createMachine({
  initial: 'PENDING',
  states: {
    PENDING: { on: { ACCEPT: 'ACCEPTED', DECLINE: 'DECLINED' } },
    ACCEPTED: {},
    DECLINED: {},
    CANCELLED: {},
  },
});

export function decideTaskAssignment(
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED',
  decision: 'ACCEPT' | 'DECLINE',
): 'ACCEPTED' | 'DECLINED' {
  const current = assignment.resolveState({ value: status, context: {} });
  const next = getNextSnapshot(assignment, current, { type: decision });
  if (
    status !== 'PENDING' ||
    (next.value !== 'ACCEPTED' && next.value !== 'DECLINED')
  )
    throw new DomainError('ASSIGNMENT_REQUEST_NOT_PENDING', 409);
  return next.value;
}
