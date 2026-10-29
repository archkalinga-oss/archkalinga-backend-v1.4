import { createMachine, getNextSnapshot } from 'xstate';
import { DomainError } from '../../common/errors/domain-error.js';
import type { RequestRelationships } from '../interfaces/request-relationships.js';

export type RequestStatus =
  | 'NEW'
  | 'UNDER_REVIEW'
  | 'ESCALATED'
  | 'APPROVED'
  | 'REJECTED'
  | 'RETURNED_FOR_REVISION'
  | 'CANCELLED';

export type RequestAction =
  | 'ASSIGN_REVIEWER'
  | 'REVIEW'
  | 'RESOLVE'
  | 'REOPEN'
  | 'ESCALATE'
  | 'SUBMIT_REVISION';

type Context = { actor: RequestRelationships; decision?: RequestStatus };

type Event = { type: RequestAction };

const resolveTransitions = (
  ['APPROVED', 'REJECTED', 'RETURNED_FOR_REVISION', 'CANCELLED'] as const
).map((status) => ({
  target: status,
  guard: ({ context }: { context: Context }) =>
    context.actor.reportee && context.decision === status,
}));

const participant = ({ context }: { context: Context }) =>
  context.actor.reportee || context.actor.assignee;

const reportee = ({ context }: { context: Context }) => context.actor.reportee;

const reviewer = ({ context }: { context: Context }) => context.actor.reviewer;

const workflow = createMachine({
  types: {} as { context: Context; events: Event },
  id: 'changeRequest',
  initial: 'NEW',
  context: {
    actor: {
      reportee: false,
      assignee: false,
      reviewer: false,
      escalatedReportee: false,
    },
  },
  states: {
    NEW: {
      on: {
        ASSIGN_REVIEWER: { target: 'UNDER_REVIEW', guard: reportee },
        RESOLVE: resolveTransitions,
        ESCALATE: { target: 'ESCALATED', guard: participant },
      },
    },
    UNDER_REVIEW: {
      on: {
        ASSIGN_REVIEWER: { target: 'UNDER_REVIEW', guard: reportee },
        REVIEW: { target: 'UNDER_REVIEW', guard: reviewer },
        RESOLVE: resolveTransitions,
        ESCALATE: { target: 'ESCALATED', guard: participant },
      },
    },
    ESCALATED: {
      on: {
        ASSIGN_REVIEWER: { target: 'ESCALATED', guard: reportee },
        REVIEW: { target: 'ESCALATED', guard: reviewer },
        RESOLVE: resolveTransitions,
        ESCALATE: { target: 'ESCALATED', guard: participant },
      },
    },
    RETURNED_FOR_REVISION: {
      on: {
        SUBMIT_REVISION: { target: 'UNDER_REVIEW', guard: participant },
        RESOLVE: resolveTransitions,
      },
    },
    APPROVED: { on: { REOPEN: { target: 'UNDER_REVIEW', guard: reportee } } },
    REJECTED: { on: { REOPEN: { target: 'UNDER_REVIEW', guard: reportee } } },
    CANCELLED: { on: { REOPEN: { target: 'UNDER_REVIEW', guard: reportee } } },
  },
});

export const isFinalRequestStatus = (status: string): boolean =>
  ['APPROVED', 'REJECTED', 'CANCELLED'].includes(status);

export function canReadRequest(actor: RequestRelationships): boolean {
  return (
    actor.reportee ||
    actor.assignee ||
    actor.reviewer ||
    actor.escalatedReportee
  );
}

export function canApplyRequestAction(
  status: RequestStatus,
  action: RequestAction,
  actor: RequestRelationships,
  decision?: RequestStatus,
): boolean {
  return workflow
    .resolveState({ value: status, context: { actor, decision } })
    .can({ type: action });
}

export function transitionChangeRequest(
  status: RequestStatus,
  action: RequestAction,
  actor: RequestRelationships,
  decision?: RequestStatus,
): RequestStatus {
  if (!canReadRequest(actor)) throw new DomainError('NOT_FOUND', 404);
  if (!canApplyRequestAction(status, action, actor, decision)) {
    if (
      ['ASSIGN_REVIEWER', 'RESOLVE', 'REOPEN'].includes(action) &&
      !actor.reportee
    )
      throw new DomainError('REQUEST_REPORTEE_REQUIRED', 403);
    if (action === 'REVIEW' && !actor.reviewer)
      throw new DomainError('ASSIGNED_REVIEWER_REQUIRED', 403);
    if (
      ['ESCALATE', 'SUBMIT_REVISION'].includes(action) &&
      !actor.reportee &&
      !actor.assignee
    )
      throw new DomainError('TASK_PARTICIPANT_REQUIRED', 403);
    if (isFinalRequestStatus(status))
      throw new DomainError('REOPEN_REQUEST_FIRST');
    if (action === 'REOPEN') throw new DomainError('REQUEST_NOT_FINAL');
    if (action === 'REVIEW') throw new DomainError('REQUEST_NOT_UNDER_REVIEW');
    if (action === 'SUBMIT_REVISION')
      throw new DomainError('REQUEST_NOT_RETURNED');
    if (status === 'RETURNED_FOR_REVISION')
      throw new DomainError('SUBMIT_REVISION_FIRST');
    throw new DomainError('INVALID_REQUEST_DECISION', 400);
  }
  const snapshot = workflow.resolveState({
    value: status,
    context: { actor, decision },
  });
  return getNextSnapshot(workflow, snapshot, { type: action })
    .value as RequestStatus;
}
