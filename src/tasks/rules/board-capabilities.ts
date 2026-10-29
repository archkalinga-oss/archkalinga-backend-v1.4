import { DomainError } from '../../common/errors/domain-error.js';
import {
  evaluateChecklistTransition,
  type ChecklistActionActor,
  type ChecklistAction,
  type ChecklistEntryState,
} from './checklist-transitions.js';
import type { ActionCapability } from '../interfaces/action-capability.js';

export type { ActionCapability } from '../interfaces/action-capability.js';

/** The action operation enforces these same rules; cards only explain which actions are allowed. */
export function boardCapabilities(
  state: ChecklistEntryState,
  actor: ChecklistActionActor,
): ActionCapability[] {
  const target = { id: 'active', stage: 'IN_PROGRESS' as const, custom: false };
  const actions: ChecklistAction[] = [
    { action: 'MOVE', target },
    { action: 'SUBMIT', reviewStatusId: 'review' },
    { action: 'ACCEPT', doneStatusId: 'done' },
    { action: 'REJECT', target },
    { action: 'WITHDRAW', target },
    { action: 'REOPEN', inProgressStatusId: 'active' },
  ];
  return [
    ...actions.map((actionInput) => {
      try {
        evaluateChecklistTransition(state, actor, actionInput);
        return { action: actionInput.action, allowed: true, reason: null };
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        return {
          action: actionInput.action,
          allowed: false,
          reason: error.code,
        };
      }
    }),
    {
      action: 'PLACE',
      allowed:
        actor.activeMember &&
        !state.branchedTaskId &&
        (actor.isAssignee || actor.isReportee),
      reason: !actor.activeMember
        ? 'ACTIVE_MEMBERSHIP_REQUIRED'
        : state.branchedTaskId
          ? 'BRANCHED_SOURCE_NOT_EXECUTABLE'
          : actor.isAssignee || actor.isReportee
            ? null
            : 'PLACEMENT_AUTHORITY_REQUIRED',
    },
  ];
}
