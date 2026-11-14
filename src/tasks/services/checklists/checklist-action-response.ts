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
  const { projectId, entryId, entry } = context;
  const progress = await loadProjectProgress(manager, projectId);
  const advisories = await executionAdvisories(manager, projectId, progress);
  return {
    replayed: true,
    receipt: saved,
    current: entry,
    advisories: advisories.get(entryId) ?? [],
  };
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
  const progress = await loadProjectProgress(manager, projectId);
  const advisories = await executionAdvisories(manager, projectId, progress);
  return {
    replayed: false,
    receipt: result,
    current,
    taskProgress: progress.tasks.get(entry.taskId),
    advisories: advisories.get(entryId) ?? [],
  };
}
