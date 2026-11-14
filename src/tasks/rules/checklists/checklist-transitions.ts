import { createMachine, getNextSnapshot } from 'xstate';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { ChecklistStage } from '../../enums/checklist-stage.js';
import type { IChecklistWorkFacts } from '../../interfaces/checklist-work-facts.interface.js';

export type { ChecklistStage } from '../../enums/checklist-stage.js';

export type { ActiveStage } from '../../interfaces/active-stage.js';

export type { IActiveChecklistStatus } from '../../interfaces/active-checklist-status.interface.js';

import type { IChecklistExecutionState } from '../../interfaces/checklist-execution-state.interface.js';

export type { IChecklistExecutionState } from '../../interfaces/checklist-execution-state.interface.js';

import type { IChecklistActionActor } from '../../interfaces/checklist-action-actor.interface.js';

export type { IChecklistActionActor } from '../../interfaces/checklist-action-actor.interface.js';

import type { ChecklistActionCommand } from '../../interfaces/checklist-action.js';

export type { ChecklistActionCommand } from '../../interfaces/checklist-action.js';

import type { IChecklistTransitionResult } from '../../interfaces/checklist-transition-result.interface.js';

export type { IChecklistTransitionResult } from '../../interfaces/checklist-transition-result.interface.js';

const checklistWorkflow = createMachine({
  id: 'checklist',
  initial: 'TODO',
  states: {
    TODO: {
      on: {
        SUBMIT: 'IN_REVIEW',
        MOVE_TODO: 'TODO',
        MOVE_ACTIVE: 'IN_PROGRESS',
      },
    },
    IN_PROGRESS: {
      on: {
        SUBMIT: 'IN_REVIEW',
        MOVE_TODO: 'TODO',
        MOVE_ACTIVE: 'IN_PROGRESS',
      },
    },
    IN_REVIEW: {
      on: {
        ACCEPT: 'DONE',
        REJECT_TODO: 'TODO',
        REJECT_ACTIVE: 'IN_PROGRESS',
        WITHDRAW_TODO: 'TODO',
        WITHDRAW_ACTIVE: 'IN_PROGRESS',
      },
    },
    DONE: { on: { REOPEN: 'IN_PROGRESS' } },
  },
});

/** This function supplies both execution and available-action explanations. */
export function evaluateChecklistTransition(
  state: IChecklistExecutionState,
  actor: IChecklistActionActor,
  input: ChecklistActionCommand,
): IChecklistTransitionResult {
  const transition = evaluateChecklistWorkTransition(
    {
      stage: state.stage,
      isBranched: Boolean(state.branchedTaskId),
      hasPendingAttempt: Boolean(state.pendingAttemptId),
      hasAcceptedAttempt: Boolean(state.acceptedAttemptId),
    },
    actor,
    input,
  );
  if (input.action === 'REOPEN' && state.acceptedAttemptId)
    return { ...transition, reopenedAttemptId: state.acceptedAttemptId };
  return transition;
}

/** Capabilities use the same XState decisions as execution, without inventing attempt IDs. */
export function evaluateChecklistWorkTransition(
  state: IChecklistWorkFacts,
  actor: IChecklistActionActor,
  input: ChecklistActionCommand,
): IChecklistTransitionResult {
  if (!actor.activeMember)
    throw new DomainError('ACTIVE_MEMBERSHIP_REQUIRED', 403);
  if (state.isBranched) throw new DomainError('BRANCHED_SOURCE_NOT_EXECUTABLE');
  const reviewer = ['ACCEPT', 'REJECT', 'REOPEN'].includes(input.action);
  if (reviewer ? !actor.isReportee : !actor.isAssignee)
    throw new DomainError(
      reviewer ? 'CURRENT_REPORTEE_REQUIRED' : 'CURRENT_ASSIGNEE_REQUIRED',
      403,
    );
  if (
    input.action === 'REOPEN' &&
    (!state.hasAcceptedAttempt ||
      state.hasPendingAttempt ||
      state.stage !== 'DONE')
  )
    throw new DomainError('COMPLETED_ACCEPTED_ITEM_REQUIRED');
  if (input.action !== 'REOPEN' && state.stage === 'DONE')
    throw new DomainError('EXPLICIT_REOPEN_REQUIRED');
  if (
    ['ACCEPT', 'REJECT', 'WITHDRAW'].includes(input.action) &&
    (state.stage !== 'IN_REVIEW' || !state.hasPendingAttempt)
  )
    throw new DomainError('ACTIVE_REVIEW_REQUIRED');
  if (
    ['MOVE', 'SUBMIT'].includes(input.action) &&
    (state.stage === 'IN_REVIEW' || state.hasPendingAttempt)
  )
    throw new DomainError('EXPLICIT_REVIEW_RESOLUTION_REQUIRED');
  const type = eventType(input);
  const current = checklistWorkflow.resolveState({ value: state.stage });
  const next = getNextSnapshot(checklistWorkflow, current, { type });
  if (next.value === current.value && input.action !== 'MOVE')
    throw new DomainError('INVALID_CHECKLIST_TRANSITION');
  const stage = next.value as ChecklistStage;
  if (input.action === 'REOPEN')
    return {
      stage,
      statusId: input.inProgressStatusId,
      attemptAction: 'NONE',
    };
  if (input.action === 'SUBMIT')
    return { stage, statusId: input.reviewStatusId, attemptAction: 'CREATE' };
  if (input.action === 'ACCEPT')
    return { stage, statusId: input.doneStatusId, attemptAction: 'ACCEPT' };
  return {
    stage,
    statusId: input.target.id,
    attemptAction: input.action === 'MOVE' ? 'NONE' : input.action,
  };
}

function eventType(input: ChecklistActionCommand): string {
  if (input.action === 'MOVE')
    return input.target.stage === 'TODO' ? 'MOVE_TODO' : 'MOVE_ACTIVE';
  if (input.action === 'REJECT' || input.action === 'WITHDRAW')
    return `${input.action}_${input.target.custom || input.target.stage === 'IN_PROGRESS' ? 'ACTIVE' : 'TODO'}`;
  return input.action;
}
