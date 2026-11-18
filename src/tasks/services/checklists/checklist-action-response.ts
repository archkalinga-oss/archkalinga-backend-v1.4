import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { saveRequestResult } from '../../../common/request-deduplication/saved-request-results.js';
import type { IChecklistSnapshot } from '../../interfaces/checklist-snapshot.interface.js';
import type { IChecklistTransitionResult } from '../../interfaces/checklist-transition-result.interface.js';
import { executionAdvisories } from '../../queries/scheduling/execution-advisories.js';
import { loadProjectProgress } from '../../queries/tasks/calculate-project-progress.js';

import type { IChecklistActionContext } from '../../interfaces/checklist-action-context.interface.js';

export async function replayChecklistAction(
  manager: EntityManager,
  context: IChecklistActionContext,
  saved: unknown,
) {
  return checklistActionResponse(manager, context, saved, context.entry, true);
}

export async function completeChecklistAction(
  manager: EntityManager,
  context: IChecklistActionContext,
  current: IChecklistSnapshot,
  transition: IChecklistTransitionResult,
  submissionId: string | undefined,
) {
  const { projectId, entryId, userId, input, entry, scope } = context;
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.taskId,
    eventType:
      input.action === 'REOPEN'
        ? 'CHECKLIST_REOPENED'
        : `CHECKLIST_${input.action}`,
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    metadata: {
      submissionId,
      acceptedAttemptId: transition.reopenedAttemptId,
      ...(input.action === 'REOPEN' ? { reason: input.note?.trim() } : {}),
    },
  });
  const result = {
    itemId: entryId,
    revision: current.revision,
    stage: transition.stage,
    ...(submissionId ? { submissionId } : {}),
  };
  await saveRequestResult(manager, scope, input, result);
  return checklistActionResponse(manager, context, result, current, false);
}

async function checklistActionResponse(
  manager: EntityManager,
  context: IChecklistActionContext,
  receipt: unknown,
  current: IChecklistSnapshot,
  replayed: boolean,
) {
  const progress = await loadProjectProgress(manager, context.projectId);
  const advisories = await executionAdvisories(
    manager,
    context.projectId,
    progress,
  );
  return {
    replayed,
    receipt,
    current,
    taskProgress: progress.tasks.get(context.entry.taskId),
    advisories: advisories.get(context.entryId) ?? [],
  };
}
