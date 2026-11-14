import { describe, expect, it } from 'vitest';
import { assertBranchAllowed } from '../tasks/hierarchy.js';
import {
  evaluateChecklistTransition,
  type IChecklistActionActor,
  type IChecklistExecutionState,
} from './checklist-transitions.js';

const assignee: IChecklistActionActor = {
  activeMember: true,
  isAssignee: true,
  isReportee: false,
};

const reportee: IChecklistActionActor = {
  activeMember: true,
  isAssignee: false,
  isReportee: true,
};

const dual: IChecklistActionActor = { ...assignee, isReportee: true };

const todo: IChecklistExecutionState = {
  stage: 'TODO',
  statusId: 'todo',
  branchedTaskId: null,
  pendingAttemptId: null,
  acceptedAttemptId: null,
};

const review: IChecklistExecutionState = {
  ...todo,
  stage: 'IN_REVIEW',
  pendingAttemptId: 'attempt-1',
};

const done: IChecklistExecutionState = {
  ...todo,
  stage: 'DONE',
  acceptedAttemptId: 'attempt-1',
};

const target = { id: 'custom', stage: 'TODO', custom: true } as const;

describe('checklist transition authority and lifecycle', () => {
  it('permits fileless submission directly from Todo with no date/dependency gate', () => {
    expect(
      evaluateChecklistTransition(todo, assignee, {
        action: 'SUBMIT',
        reviewStatusId: 'review',
      }),
    ).toEqual({
      stage: 'IN_REVIEW',
      statusId: 'review',
      attemptAction: 'CREATE',
    });
  });
  it('accepts self approval only through current reportee relationship', () => {
    expect(
      evaluateChecklistTransition(review, dual, {
        action: 'ACCEPT',
        doneStatusId: 'done',
      }).stage,
    ).toBe('DONE');
    expect(() =>
      evaluateChecklistTransition(review, assignee, {
        action: 'ACCEPT',
        doneStatusId: 'done',
      }),
    ).toThrow('CURRENT_REPORTEE_REQUIRED');
  });
  it('refuses generic movement out of Review even for a dual-role actor', () => {
    expect(() =>
      evaluateChecklistTransition(review, dual, { action: 'MOVE', target }),
    ).toThrow('EXPLICIT_REVIEW_RESOLUTION_REQUIRED');
    expect(
      evaluateChecklistTransition(review, dual, { action: 'WITHDRAW', target })
        .attemptAction,
    ).toBe('WITHDRAW');
    expect(
      evaluateChecklistTransition(review, dual, { action: 'REJECT', target })
        .attemptAction,
    ).toBe('REJECT');
  });
  it('returns rejected custom statuses to effective In Progress', () => {
    expect(
      evaluateChecklistTransition(review, reportee, {
        action: 'REJECT',
        target,
      }).stage,
    ).toBe('IN_PROGRESS');
    expect(
      evaluateChecklistTransition(todo, assignee, { action: 'MOVE', target })
        .stage,
    ).toBe('TODO');
  });
  it('requires an active attempt for decisions and rejects repeat submissions', () => {
    expect(() =>
      evaluateChecklistTransition(todo, reportee, {
        action: 'ACCEPT',
        doneStatusId: 'done',
      }),
    ).toThrow('ACTIVE_REVIEW_REQUIRED');
    expect(() =>
      evaluateChecklistTransition(review, assignee, {
        action: 'SUBMIT',
        reviewStatusId: 'review',
      }),
    ).toThrow('EXPLICIT_REVIEW_RESOLUTION_REQUIRED');
  });
  it('reopens only for current owning reportee and retains immutable accepted history', () => {
    const snapshot = structuredClone(done);
    expect(
      evaluateChecklistTransition(done, reportee, {
        action: 'REOPEN',
        inProgressStatusId: 'progress',
      }),
    ).toEqual({
      stage: 'IN_PROGRESS',
      statusId: 'progress',
      attemptAction: 'NONE',
      reopenedAttemptId: 'attempt-1',
    });
    expect(done).toEqual(snapshot);
    expect(() =>
      evaluateChecklistTransition(done, assignee, {
        action: 'REOPEN',
        inProgressStatusId: 'progress',
      }),
    ).toThrow('CURRENT_REPORTEE_REQUIRED');
    expect(() =>
      evaluateChecklistTransition(done, dual, { action: 'MOVE', target }),
    ).toThrow('EXPLICIT_REOPEN_REQUIRED');
  });
  it('does not preserve rights after membership revocation', () => {
    expect(() =>
      evaluateChecklistTransition(
        done,
        { ...reportee, activeMember: false },
        { action: 'REOPEN', inProgressStatusId: 'progress' },
      ),
    ).toThrow('ACTIVE_MEMBERSHIP_REQUIRED');
  });
  it('never independently executes or reopens branched sources', () => {
    expect(() =>
      evaluateChecklistTransition({ ...done, branchedTaskId: 'child' }, dual, {
        action: 'REOPEN',
        inProgressStatusId: 'progress',
      }),
    ).toThrow('BRANCHED_SOURCE_NOT_EXECUTABLE');
  });
  it('requires assignee creation authority and unfinished non-review work to branch', () => {
    expect(() => assertBranchAllowed(todo, assignee, true)).not.toThrow();
    expect(() => assertBranchAllowed(todo, reportee, true)).toThrow(
      'BRANCH_AUTHORITY_REQUIRED',
    );
    expect(() => assertBranchAllowed(todo, assignee, false)).toThrow(
      'BRANCH_AUTHORITY_REQUIRED',
    );
    expect(() => assertBranchAllowed(review, assignee, true)).toThrow(
      'WITHDRAW_BEFORE_BRANCHING',
    );
    expect(() => assertBranchAllowed(done, assignee, true)).toThrow(
      'EXPLICIT_REOPEN_REQUIRED',
    );
    expect(() =>
      assertBranchAllowed({ ...todo, branchedTaskId: 'child' }, assignee, true),
    ).toThrow('ALREADY_BRANCHED');
  });
});
