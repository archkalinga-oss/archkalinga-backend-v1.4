import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import type { IChecklistAttemptRow } from '../../interfaces/checklist-attempt-row.interface.js';
import type { IChecklistSnapshot } from '../../interfaces/checklist-snapshot.interface.js';
import type { IChecklistStatusRow } from '../../interfaces/checklist-status-row.interface.js';
import {
  evaluateChecklistTransition,
  type ChecklistActionCommand,
  type ChecklistStage,
} from './checklist-transitions.js';

export function decideChecklistAction(
  entry: IChecklistSnapshot,
  checklistActionDto: ChecklistActionDto,
  attempts: IChecklistAttemptRow[],
  statuses: IChecklistStatusRow[],
  access: { isAssignee: boolean; isReportee: boolean },
) {
  if (entry.linkedChildTaskId)
    throw new DomainError('BRANCHED_SOURCE_NOT_EXECUTABLE');
  const pending = attempts.find((attempt) => attempt.outcome === 'PENDING');
  const accepted = attempts.find((attempt) => attempt.outcome === 'ACCEPTED');
  const canonical = (stage: ChecklistStage) =>
    requireFound(
      statuses.find((status) => status.canonical && status.stage === stage),
    ).id;
  if (
    checklistActionDto.action === 'PLACE' &&
    checklistActionDto.targetStatusId !== undefined &&
    checklistActionDto.targetStatusId !== entry.statusId
  )
    throw new DomainError('PLACEMENT_STATUS_MISMATCH');
  const action =
    checklistActionDto.action === 'PLACE'
      ? undefined
      : buildAction(checklistActionDto, statuses, canonical);
  if (
    checklistActionDto.action === 'PLACE' &&
    !access.isAssignee &&
    !access.isReportee
  )
    throw new DomainError('PLACEMENT_AUTHORITY_REQUIRED', 403);
  const transition =
    checklistActionDto.action === 'PLACE'
      ? {
          stage: requireFound(entry.effectiveStage),
          statusId: requireFound(entry.statusId),
          attemptAction: 'NONE' as const,
        }
      : evaluateChecklistTransition(
          {
            stage: requireFound(entry.effectiveStage),
            statusId: requireFound(entry.statusId),
            branchedTaskId: null,
            pendingAttemptId: pending?.id ?? null,
            acceptedAttemptId: accepted?.id ?? null,
          },
          {
            activeMember: true,
            isAssignee: access.isAssignee,
            isReportee: access.isReportee,
          },
          requireFound(action),
        );
  return transition;
}

function buildAction(
  checklistActionDto: ChecklistActionDto,
  statuses: IChecklistStatusRow[],
  canonical: (stage: ChecklistStage) => string,
): ChecklistActionCommand {
  if (checklistActionDto.action === 'SUBMIT')
    return { action: 'SUBMIT', reviewStatusId: canonical('IN_REVIEW') };
  if (checklistActionDto.action === 'ACCEPT')
    return { action: 'ACCEPT', doneStatusId: canonical('DONE') };
  if (checklistActionDto.action === 'REOPEN')
    return { action: 'REOPEN', inProgressStatusId: canonical('IN_PROGRESS') };
  const target = requireFound(
    statuses.find(
      (status) =>
        status.id ===
        (checklistActionDto.targetStatusId ?? canonical('IN_PROGRESS')),
    ),
  );
  if (target.stage !== 'TODO' && target.stage !== 'IN_PROGRESS')
    throw new DomainError('INVALID_ACTIVE_STATUS');
  return {
    action:
      checklistActionDto.action === 'PLACE'
        ? 'MOVE'
        : checklistActionDto.action,
    target: { id: target.id, stage: target.stage, custom: !target.canonical },
  };
}
