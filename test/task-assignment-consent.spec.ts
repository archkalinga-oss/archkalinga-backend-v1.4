import { expect, it } from 'vitest';
import { decideTaskAssignment } from '../src/tasks/rules/tasks/task-assignment-transitions.js';

it('activates responsibility only on explicit acceptance of a pending request', () => {
  expect(decideTaskAssignment('PENDING', 'ACCEPT')).toBe('ACCEPTED');
  expect(decideTaskAssignment('PENDING', 'DECLINE')).toBe('DECLINED');
});

it('rejects decisions on cancelled, declined or already acknowledged assignments', () => {
  for (const state of ['ACCEPTED', 'DECLINED', 'CANCELLED'] as const)
    for (const decision of ['ACCEPT', 'DECLINE'] as const)
      expect(() => decideTaskAssignment(state, decision)).toThrow(
        'ASSIGNMENT_REQUEST_NOT_PENDING',
      );
});
