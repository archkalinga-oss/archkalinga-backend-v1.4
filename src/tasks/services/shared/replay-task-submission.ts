import { getChangeRequestAccess } from '../../../change-requests/queries/access.js';
import type { EntityManager } from 'typeorm';
import type { RequestResultScope } from '../../../common/request-deduplication/interfaces/request-result-scope.js';
import { findSavedRequestResult } from '../../../common/request-deduplication/saved-request-results.js';
import {
  requireManager,
  requireProjectAccess,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { readTask } from '../../queries/tasks/read-tasks.js';

export async function replayTaskSubmission(
  manager: EntityManager,
  retryScope: RequestResultScope,
  retryPayload: unknown,
) {
  await requireProjectAccess(
    manager,
    retryScope.projectId,
    retryScope.actorUserId,
  );
  if (
    retryScope.operationName === 'EDIT_TASK_SUBMISSION' &&
    retryScope.taskId
  ) {
    requireManager(
      await requireTaskAccess(
        manager,
        retryScope.projectId,
        retryScope.taskId,
        retryScope.actorUserId,
      ),
    );
  }
  if (
    retryPayload &&
    typeof retryPayload === 'object' &&
    'relatedChangeRequestId' in retryPayload &&
    typeof retryPayload.relatedChangeRequestId === 'string'
  )
    await getChangeRequestAccess(
      manager,
      retryScope.projectId,
      retryPayload.relatedChangeRequestId,
      retryScope.actorUserId,
    );
  const savedReceipt = await findSavedRequestResult(
    manager,
    retryScope,
    retryPayload,
  );
  if (savedReceipt === undefined) return undefined;
  if (
    typeof savedReceipt !== 'object' ||
    savedReceipt === null ||
    !('taskId' in savedReceipt) ||
    typeof savedReceipt.taskId !== 'string' ||
    !('runId' in savedReceipt) ||
    typeof savedReceipt.runId !== 'string'
  )
    throw new Error('Invalid saved task-submission result');
  return {
    receipt: { taskId: savedReceipt.taskId, runId: savedReceipt.runId },
    current: await readTask(
      manager,
      retryScope.projectId,
      savedReceipt.taskId,
      retryScope.actorUserId,
    ),
    replayed: true,
  };
}
