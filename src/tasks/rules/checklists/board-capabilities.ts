import { checklistActionRequiredFields } from './checklist-action-input.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { IActionCapability } from '../../interfaces/action-capability.interface.js';
import type { IChecklistWorkFacts } from '../../interfaces/checklist-work-facts.interface.js';
import {
  evaluateChecklistWorkTransition,
  type ChecklistActionCommand,
  type IChecklistActionActor,
} from './checklist-transitions.js';

export type { IActionCapability } from '../../interfaces/action-capability.interface.js';

/** The action operation enforces these same rules; cards only explain which actions are allowed. */
export function boardCapabilities(
  state: IChecklistWorkFacts,
  actor: IChecklistActionActor,
): IActionCapability[] {
  const target = { id: 'active', stage: 'IN_PROGRESS' as const, custom: false };
  const actions: ChecklistActionCommand[] = [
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
        evaluateChecklistWorkTransition(state, actor, actionInput);
        return {
          action: actionInput.action,
          allowed: true,
          reason: null,
          requiredFields: checklistActionRequiredFields(actionInput.action),
        };
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        return {
          action: actionInput.action,
          allowed: false,
          reason: error.code,
          requiredFields: checklistActionRequiredFields(actionInput.action),
        };
      }
    }),
    placementCapability(state, actor),
  ];
}

function placementCapability(
  state: IChecklistWorkFacts,
  actor: IChecklistActionActor,
): IActionCapability {
  let reason: string | null = null;
  if (!actor.activeMember) reason = 'ACTIVE_MEMBERSHIP_REQUIRED';
  else if (state.isBranched) reason = 'BRANCHED_SOURCE_NOT_EXECUTABLE';
  else if (!actor.isAssignee && !actor.isReportee)
    reason = 'PLACEMENT_AUTHORITY_REQUIRED';
  return {
    action: 'PLACE',
    allowed: reason === null,
    reason,
    requiredFields: checklistActionRequiredFields('PLACE'),
  };
}
