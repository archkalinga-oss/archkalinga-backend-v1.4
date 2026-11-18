import { expect, it } from 'vitest';
import { boardCapabilities } from './board-capabilities.js';

const state = {
  stage: 'DONE' as const,
  isBranched: false,
  hasPendingAttempt: false,
  hasAcceptedAttempt: true,
};

it('only the owning reviewer can reopen while either executor or reviewer may place completed cards', () => {
  const executor = boardCapabilities(state, {
    activeMember: true,
    isAssignee: true,
    isReportee: false,
  });
  expect(executor.find((entry) => entry.action === 'PLACE')?.allowed).toBe(
    true,
  );
  expect(executor.find((entry) => entry.action === 'REOPEN')).toMatchObject({
    allowed: false,
    reason: 'CURRENT_REPORTEE_REQUIRED',
  });
  expect(
    boardCapabilities(state, {
      activeMember: true,
      isAssignee: false,
      isReportee: true,
    }).find((entry) => entry.action === 'REOPEN')?.allowed,
  ).toBe(true);
});

it('read-only actors have no executable or placement capability', () => {
  expect(
    boardCapabilities(state, {
      activeMember: true,
      isAssignee: false,
      isReportee: false,
    }).every((entry) => !entry.allowed),
  ).toBe(true);
});

it('matches execution authority and review-state errors for every role/state combination', async () => {
  const { evaluateChecklistTransition } =
    await import('./checklist-transitions.js');
  const { DomainError } =
    await import('../../../common/errors/domain-error.js');
  const actions: import('../../interfaces/checklist-action.js').ChecklistActionCommand[] =
    [
      {
        action: 'MOVE',
        target: { id: 'status', stage: 'IN_PROGRESS', custom: false },
      },
      { action: 'SUBMIT', reviewStatusId: 'status' },
      { action: 'ACCEPT', doneStatusId: 'status' },
      {
        action: 'REJECT',
        target: { id: 'status', stage: 'IN_PROGRESS', custom: false },
      },
      {
        action: 'WITHDRAW',
        target: { id: 'status', stage: 'IN_PROGRESS', custom: false },
      },
      { action: 'REOPEN', inProgressStatusId: 'status' },
    ];
  const stages = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const;
  for (const stage of stages)
    for (const isBranched of [false, true])
      for (const hasPendingAttempt of [false, true])
        for (const hasAcceptedAttempt of [false, true])
          for (const activeMember of [false, true])
            for (const isAssignee of [false, true])
              for (const isReportee of [false, true]) {
                const facts = {
                  stage,
                  isBranched,
                  hasPendingAttempt,
                  hasAcceptedAttempt,
                };
                const actor = { activeMember, isAssignee, isReportee };
                const capabilities = boardCapabilities(facts, actor);
                for (const action of actions) {
                  let reason: string | null = null;
                  try {
                    evaluateChecklistTransition(
                      {
                        stage,
                        statusId: 'status',
                        branchedTaskId: isBranched ? 'child' : null,
                        pendingAttemptId: hasPendingAttempt
                          ? 'pending-id'
                          : null,
                        acceptedAttemptId: hasAcceptedAttempt
                          ? 'accepted-id'
                          : null,
                      },
                      actor,
                      action,
                    );
                  } catch (error) {
                    if (!(error instanceof DomainError)) throw error;
                    reason = error.code;
                  }
                  expect(
                    capabilities.find(
                      (capability) => capability.action === action.action,
                    ),
                  ).toEqual({
                    action: action.action,
                    allowed: reason === null,
                    reason,
                    requiredFields: action.action === 'REOPEN' ? ['note'] : [],
                  });
                }
              }
  const reopened = evaluateChecklistTransition(
    {
      stage: 'DONE',
      statusId: 'status',
      branchedTaskId: null,
      pendingAttemptId: null,
      acceptedAttemptId: 'immutable-attempt',
    },
    { activeMember: true, isAssignee: false, isReportee: true },
    { action: 'REOPEN', inProgressStatusId: 'status' },
  );
  expect(reopened.reopenedAttemptId).toBe('immutable-attempt');
});
