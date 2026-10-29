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
};

const reviewer = {
  reportee: false,
  assignee: false,
  reviewer: true,
  escalatedReportee: false,
};

const assignee = {
  reportee: false,
  assignee: true,
  reviewer: false,
  escalatedReportee: false,
};

it('uses XState to permit assigned reviews and current reportee decisions while preserving final/revision gates', () => {
  expect(transitionChangeRequest('NEW', 'ASSIGN_REVIEWER', reportee)).toBe(
    'UNDER_REVIEW',
  );
  expect(
    transitionChangeRequest('UNDER_REVIEW', 'REVIEW', reviewer, 'APPROVED'),
  ).toBe('UNDER_REVIEW');
  expect(
    transitionChangeRequest('UNDER_REVIEW', 'RESOLVE', reportee, 'APPROVED'),
  ).toBe('APPROVED');
  expect(() =>
    transitionChangeRequest('APPROVED', 'REVIEW', reviewer, 'REJECTED'),
  ).toThrow('REOPEN_REQUEST_FIRST');
  expect(transitionChangeRequest('APPROVED', 'REOPEN', reportee)).toBe(
    'UNDER_REVIEW',
  );
  expect(
    transitionChangeRequest(
      'RETURNED_FOR_REVISION',
      'SUBMIT_REVISION',
      assignee,
    ),
  ).toBe('UNDER_REVIEW');
  expect(() =>
    transitionChangeRequest(
      'RETURNED_FOR_REVISION',
      'ASSIGN_REVIEWER',
      reportee,
    ),
  ).toThrow('SUBMIT_REVISION_FIRST');
});

it('shares permission policy with available action explanations and never grants reviewer reportee authority', () => {
  for (const status of [
    'NEW',
    'UNDER_REVIEW',
    'ESCALATED',
    'RETURNED_FOR_REVISION',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
  ] as const) {
    for (const actor of [reportee, reviewer, assignee]) {
      for (const action of [
        'ASSIGN_REVIEWER',
        'REVIEW',
        'RESOLVE',
        'REOPEN',
        'ESCALATE',
        'SUBMIT_REVISION',
      ] as const) {
        if (canApplyRequestAction(status, action, actor, 'APPROVED'))
          expect(() =>
            transitionChangeRequest(status, action, actor, 'APPROVED'),
          ).not.toThrow();
        else
          expect(() =>
            transitionChangeRequest(status, action, actor, 'APPROVED'),
          ).toThrow();
      }
    }
  }
  expect(() =>
    transitionChangeRequest('UNDER_REVIEW', 'RESOLVE', reviewer, 'APPROVED'),
  ).toThrow('REQUEST_REPORTEE_REQUIRED');
});
