import { requireFound } from '../../../common/errors/domain-error.js';
import type { ITaskDetailsReadData } from '../../interfaces/task-details-read-data.interface.js';
import { boardCapabilities } from '../../rules/checklists/board-capabilities.js';
import { checklistStage } from '../../rules/checklists/checklist-stage.js';
import { publicChecklistEntryFields } from '../checklists/public-checklist-entry-fields.js';
import { publicTaskFields } from './public-task-fields.js';

/** Assemble reviewed public data without queries or writes. Serializers remain the HTTP boundary. */
export function buildTaskDetailsResponse(
  taskDetailsData: ITaskDetailsReadData,
) {
  const {
    taskAccess,
    taskEntity,
    projectProgress,
    visibleTaskEntities,
    projectMembershipRows,
    assignmentEntities,
    advisories,
    labelIds,
  } = taskDetailsData;
  const visibleTaskIds = new Set(visibleTaskEntities.map((item) => item.id));
  const membershipByUserId = new Map<string, { id: string }>();
  for (const membership of projectMembershipRows)
    if (!membershipByUserId.has(membership.user_id))
      membershipByUserId.set(membership.user_id, membership);
  const checklist = buildTaskChecklist(taskDetailsData, visibleTaskIds);
  return {
    ...publicTaskFields(taskEntity),
    labelIds,
    advisories: advisories.get(taskEntity.id) ?? [],
    parentTaskId: visibleTaskIds.has(taskEntity.parentTask?.id ?? '')
      ? (taskEntity.parentTask?.id ?? null)
      : null,
    reporteeMembershipId:
      membershipByUserId.get(taskEntity.reportee!.id)?.id ?? null,
    assigneeMembershipIds: assignmentEntities.flatMap(
      (assignment) => membershipByUserId.get(assignment.user!.id)?.id ?? [],
    ),
    ...projectProgress.tasks.get(taskEntity.id),
    checklist,
    children: visibleTaskEntities
      .filter((child) => (child.parentTask?.id ?? null) === taskEntity.id)
      .map((child) => ({
        id: child.id,
        title: child.title,
        ...projectProgress.tasks.get(child.id),
      })),
    capabilities: {
      canManage: taskAccess.canManage,
      canExecute: taskAccess.isAssignee,
      canReview: taskAccess.isReportee,
    },
  };
}

function buildTaskChecklist(
  taskDetailsData: ITaskDetailsReadData,
  visibleTaskIds: ReadonlySet<string>,
) {
  const {
    checklistEntities,
    projectProgress,
    checklistAttemptRows,
    advisories,
    taskAccess,
  } = taskDetailsData;
  const outcomesByChecklistId = new Map<string, Set<string>>();
  for (const attempt of checklistAttemptRows) {
    const outcomes =
      outcomesByChecklistId.get(attempt.checklist_entry_id) ??
      new Set<string>();
    outcomes.add(attempt.outcome);
    outcomesByChecklistId.set(attempt.checklist_entry_id, outcomes);
  }
  return checklistEntities.map((entry) => {
    const branchProgress = entry.linkedChildTask
      ? projectProgress.tasks.get(entry.linkedChildTask.id)
      : undefined;
    const stage = entry.linkedChildTask
      ? requireFound(branchProgress).stage
      : (checklistStage(entry.effectiveStage) ?? 'TODO');
    const linkedChildTaskId = visibleTaskIds.has(
      entry.linkedChildTask?.id ?? '',
    )
      ? (entry.linkedChildTask?.id ?? null)
      : null;
    const workFacts = {
      stage,
      isBranched: Boolean(entry.linkedChildTask),
      hasPendingAttempt:
        outcomesByChecklistId.get(entry.id)?.has('PENDING') ?? false,
      hasAcceptedAttempt:
        outcomesByChecklistId.get(entry.id)?.has('ACCEPTED') ?? false,
    };
    return {
      ...publicChecklistEntryFields(entry),
      effectiveStage: stage,
      advisories: advisories.get(entry.id) ?? [],
      linkedChildTaskId,
      capabilities: boardCapabilities(workFacts, {
        activeMember: true,
        isAssignee: taskAccess.isAssignee,
        isReportee: taskAccess.isReportee,
      }),
      ...(branchProgress ? { progress: branchProgress } : {}),
    };
  });
}
