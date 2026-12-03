import { expect, it } from 'vitest';
import {
  canApplyRequestAction,
  transitionChangeRequest,
} from './change-request.workflow.js';

const reportee = {
  reportee: true,
  assignee: false,
  reviewer: false,
  escalatedReportee: false,
  current: true,
  canEscalate: true,
  workComplete: true,
  canReturn: true,
};

const requester = {
  ...reportee,
  reportee: false,
  assignee: true,
  requester: true,
  atRequester: true,
};

it('requires bottom-up handoff, completed work and requester confirmation', () => {
  expect(
    canApplyRequestAction('OPEN', 'TRANSFER', {
      ...reportee,
      current: false,
      canTransfer: true,
    }),
  ).toBe(true);
  expect(
    transitionChangeRequest('OPEN', 'TRANSFER', {
      ...reportee,
      current: false,
      canTransfer: true,
    }),
  ).toBe('OPEN');
  expect(transitionChangeRequest('OPEN', 'ESCALATE', reportee)).toBe(
    'ESCALATED',
  );
  expect(transitionChangeRequest('ESCALATED', 'REQUIRE_WORK', reportee)).toBe(
    'AWAITING_WORK',
  );
  expect(
    canApplyRequestAction('AWAITING_WORK', 'PROPOSE_RESOLUTION', {
      ...reportee,
      workComplete: false,
    }),
  ).toBe(false);
  expect(
    transitionChangeRequest('AWAITING_WORK', 'PROPOSE_RESOLUTION', reportee),
  ).toBe('RESOLUTION_PROPOSED');
  expect(canApplyRequestAction('RESOLUTION_PROPOSED', 'ACCEPT', reportee)).toBe(
    false,
  );
  expect(
    transitionChangeRequest('RESOLUTION_PROPOSED', 'PASS_DOWN', reportee),
  ).toBe('RESOLUTION_PROPOSED');
  expect(
    canApplyRequestAction('RESOLUTION_PROPOSED', 'PASS_DOWN', requester),
  ).toBe(false);
  expect(
    transitionChangeRequest('RESOLUTION_PROPOSED', 'ACCEPT', requester),
  ).toBe('RESOLVED');
});

it('shares actual transitions with capabilities and denies inactive participants', () => {
  for (const status of [
    'OPEN',
    'ESCALATED',
    'AWAITING_WORK',
    'RESOLUTION_PROPOSED',
    'RESOLVED',
    'CLOSED',
  ] as const)
    for (const action of [
      'ESCALATE',
      'PROPOSE_RESOLUTION',
      'REQUIRE_WORK',
      'PASS_DOWN',
      'ACCEPT',
      'RETURN',
      'CLOSE',
      'REOPEN',
      'TRANSFER',
    ] as const)
      for (const actor of [
        reportee,
        requester,
        { ...reportee, current: false },
        { ...reportee, reportee: false, current: false, reviewer: true },
      ]) {
        if (canApplyRequestAction(status, action, actor))
          expect(() =>
            transitionChangeRequest(status, action, actor),
          ).not.toThrow();
        else
          expect(() =>
            transitionChangeRequest(status, action, actor),
          ).toThrow();
      }
});
