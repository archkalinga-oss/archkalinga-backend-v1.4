import { createMachine, getNextSnapshot } from 'xstate';
import { DomainError } from '../../common/errors/domain-error.js';
import type { RequestRelationships } from '../interfaces/request-relationships.js';

export type RequestStatus =
  | 'OPEN'
  | 'ESCALATED'
  | 'AWAITING_WORK'
  | 'RESOLUTION_PROPOSED'
  | 'RESOLVED'
  | 'CLOSED';

export type RequestAction =
  | 'ESCALATE'
  | 'PROPOSE_RESOLUTION'
  | 'REQUIRE_WORK'
  | 'PASS_DOWN'
  | 'ACCEPT'
  | 'RETURN'
  | 'CLOSE'
  | 'REOPEN'
  | 'TRANSFER';

type Context = { actor: RequestRelationships };

type Event = { type: RequestAction };

const current = ({ context }: { context: Context }) =>
  Boolean(context.actor.current && !context.actor.atRequester);

const workComplete = ({ context }: { context: Context }) =>
  Boolean(
    context.actor.current &&
    !context.actor.atRequester &&
    context.actor.workComplete,
  );

const shared = {
  ESCALATE: {
    target: 'ESCALATED',
    guard: ({ context }: { context: Context }) =>
      Boolean(context.actor.current && context.actor.canEscalate),
  },
  PROPOSE_RESOLUTION: { target: 'RESOLUTION_PROPOSED', guard: workComplete },
  REQUIRE_WORK: { target: 'AWAITING_WORK', guard: current },
  CLOSE: { target: 'CLOSED', guard: current },
  TRANSFER: {
    guard: ({ context }: { context: Context }) =>
      Boolean(context.actor.canTransfer),
  },
};

const workflow = createMachine({
  types: {} as { context: Context; events: Event },
  id: 'changeRequest',
  initial: 'OPEN',
  context: {
    actor: {
      reportee: false,
      assignee: false,
    },
  },
  states: {
    OPEN: {
      on: { ...shared, TRANSFER: { ...shared.TRANSFER, target: 'OPEN' } },
    },
    ESCALATED: {
      on: { ...shared, TRANSFER: { ...shared.TRANSFER, target: 'ESCALATED' } },
    },
    AWAITING_WORK: {
      on: {
        ...shared,
        TRANSFER: { ...shared.TRANSFER, target: 'AWAITING_WORK' },
      },
    },
    RESOLUTION_PROPOSED: {
      on: {
        REQUIRE_WORK: shared.REQUIRE_WORK,
        CLOSE: shared.CLOSE,
        PASS_DOWN: { target: 'RESOLUTION_PROPOSED', guard: workComplete },
        ACCEPT: {
          target: 'RESOLVED',
          guard: ({ context }) =>
            Boolean(
              context.actor.current &&
              context.actor.atRequester &&
              context.actor.requester &&
              context.actor.workComplete,
            ),
        },
        RETURN: {
          target: 'ESCALATED',
          guard: ({ context }) =>
            Boolean(context.actor.current && context.actor.canReturn),
        },
        TRANSFER: { ...shared.TRANSFER, target: 'RESOLUTION_PROPOSED' },
      },
    },
    RESOLVED: {
      on: {
        REOPEN: {
          target: 'OPEN',
          guard: ({ context }) => Boolean(context.actor.requester),
        },
      },
    },
    CLOSED: {
      on: {
        REOPEN: {
          target: 'OPEN',
          guard: ({ context }) => Boolean(context.actor.requester),
        },
      },
    },
  },
});

export const isFinalRequestStatus = (status: string): boolean =>
  ['RESOLVED', 'CLOSED'].includes(status);

export function canReadRequest(actor: RequestRelationships): boolean {
  return (
    actor.reportee ||
    actor.assignee ||
    Boolean(actor.requester || actor.canTransfer)
  );
}

export function canApplyRequestAction(
  status: RequestStatus,
  action: RequestAction,
  actor: RequestRelationships,
): boolean {
  return workflow
    .resolveState({ value: status, context: { actor } })
    .can({ type: action });
}

export function transitionChangeRequest(
  status: RequestStatus,
  action: RequestAction,
  actor: RequestRelationships,
): RequestStatus {
  if (!canReadRequest(actor)) throw new DomainError('NOT_FOUND', 404);
  if (!canApplyRequestAction(status, action, actor))
    throw new DomainError('REQUEST_ACTION_FORBIDDEN', 403);
  return getNextSnapshot(
    workflow,
    workflow.resolveState({ value: status, context: { actor } }),
    { type: action },
  ).value as RequestStatus;
}
