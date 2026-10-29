import { createMachine, getNextSnapshot } from 'xstate';
import { DomainError } from '../../common/errors/domain-error.js';
import type { Stage } from '../interfaces/checklist-stage.js';

export type { Stage } from '../interfaces/checklist-stage.js';

export type { ActiveStage } from '../interfaces/active-stage.js';

export type { ActiveStatus } from '../interfaces/active-status.js';

import type { ChecklistEntryState } from '../interfaces/checklist-entry-state.js';

export type { ChecklistEntryState } from '../interfaces/checklist-entry-state.js';

import type { ChecklistActionActor } from '../interfaces/checklist-action-actor.js';

export type { ChecklistActionActor } from '../interfaces/checklist-action-actor.js';

import type { ChecklistAction } from '../interfaces/checklist-action.js';

export type { ChecklistAction } from '../interfaces/checklist-action.js';

import type { ChecklistEntryTransition } from '../interfaces/checklist-entry-transition.js';

export type { ChecklistEntryTransition } from '../interfaces/checklist-entry-transition.js';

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
  state: ChecklistEntryState,
  actor: ChecklistActionActor,
  input: ChecklistAction,
): ChecklistEntryTransition {
  if (!actor.activeMember)
    throw new DomainError('ACTIVE_MEMBERSHIP_REQUIRED', 403);
  if (state.branchedTaskId)
    throw new DomainError('BRANCHED_SOURCE_NOT_EXECUTABLE');
  const reviewer = ['ACCEPT', 'REJECT', 'REOPEN'].includes(input.action);
  if (reviewer ? !actor.isReportee : !actor.isAssignee)
    throw new DomainError(
      reviewer ? 'CURRENT_REPORTEE_REQUIRED' : 'CURRENT_ASSIGNEE_REQUIRED',
      403,
    );
  if (
    input.action === 'REOPEN' &&
    (!state.acceptedAttemptId ||
      state.pendingAttemptId ||
      state.stage !== 'DONE')
  )
    throw new DomainError('COMPLETED_ACCEPTED_ITEM_REQUIRED');
  if (input.action !== 'REOPEN' && state.stage === 'DONE')
    throw new DomainError('EXPLICIT_REOPEN_REQUIRED');
  if (
    ['ACCEPT', 'REJECT', 'WITHDRAW'].includes(input.action) &&
    (state.stage !== 'IN_REVIEW' || !state.pendingAttemptId)
  )
    throw new DomainError('ACTIVE_REVIEW_REQUIRED');
  if (
    ['MOVE', 'SUBMIT'].includes(input.action) &&
    (state.stage === 'IN_REVIEW' || state.pendingAttemptId)
  )
    throw new DomainError('EXPLICIT_REVIEW_RESOLUTION_REQUIRED');
  const type = eventType(input);
  const current = checklistWorkflow.resolveState({ value: state.stage });
  const next = getNextSnapshot(checklistWorkflow, current, { type });
  if (next.value === current.value && input.action !== 'MOVE')
    throw new DomainError('INVALID_CHECKLIST_TRANSITION');
  const stage = next.value as Stage;
  if (input.action === 'REOPEN')
    return {
      stage,
      statusId: input.inProgressStatusId,
      attemptAction: 'NONE',
      reopenedAttemptId: state.acceptedAttemptId!,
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

function eventType(input: ChecklistAction): string {
  if (input.action === 'MOVE')
    return input.target.stage === 'TODO' ? 'MOVE_TODO' : 'MOVE_ACTIVE';
  if (input.action === 'REJECT' || input.action === 'WITHDRAW')
    return `${input.action}_${input.target.custom || input.target.stage === 'IN_PROGRESS' ? 'ACTIVE' : 'TODO'}`;
  return input.action;
}
