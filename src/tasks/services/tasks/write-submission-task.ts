import type { EntityManager } from 'typeorm';
import { readSavedRequestId } from '../../helpers/shared/read-saved-request-id.js';
import type { ITaskCreationOptions } from '../../interfaces/task-creation-options.interface.js';
import { requireProjectAccess } from '../../queries/shared/access.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { buildLegacyTaskRetryPayload } from '../../rules/tasks/build-legacy-task-retry-payload.js';
import { normalizeTaskRecordInput } from '../../rules/tasks/normalize-task-record-input.js';
import { validateTaskInputAliases } from '../../rules/tasks/validate-task-input-aliases.js';
import { persistOrdinaryTask } from './ordinary-task-records.js';
import { recordTaskScheduleOverride } from './record-task-schedule-override.js';

import type { RequestResultScope } from '../../../common/request-deduplication/interfaces/request-result-scope.js';
import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { requireTaskAccess } from '../../queries/shared/access.js';

import { recalculateProject } from '../scheduling/recalculate-project.js';

/** Compatibility entry for internal callers. Public forms use TaskCreationService. */
export async function writeSubmissionTask(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  legacyCreationInput: ILegacyTaskCreationInput,
  options: ITaskCreationOptions = {},
): Promise<{ taskId: string; replayed: boolean }> {
  const access = await requireProjectAccess(manager, projectId, actorUserId);
  validateTaskInputAliases(legacyCreationInput);
  const assigneeUserIds =
    legacyCreationInput.assignedMembers?.map((member) => member.userId) ??
    (await resolveTaskAssignees(manager, projectId, legacyCreationInput));
  const context = { access, assigneeUserIds };
  const persistenceInput = normalizeTaskRecordInput(legacyCreationInput);
  const retryPayload = buildLegacyTaskRetryPayload(
    legacyCreationInput,
    assigneeUserIds,
  );

  const scope: RequestResultScope = {
    projectId,
    actorUserId,
    scope: 'PROJECT',
    operationName: 'CREATE_TASK',
    idempotencyKey: legacyCreationInput.idempotencyKey,
  };

  const savedReceipt = await findSavedRequestResult(
    manager,
    scope,
    retryPayload,
  );

  if (savedReceipt !== undefined) {
    const taskId = readSavedRequestId(
      savedReceipt,
      'taskId',
      'Invalid saved task result',
    );

    await requireTaskAccess(manager, projectId, taskId, actorUserId);

    return { taskId, replayed: true };
  }

  const { task: taskEntity, activity: creationActivity } =
    await persistOrdinaryTask(
      manager,
      projectId,
      actorUserId,
      persistenceInput,
      context,
    );
  await recordActivityAndQueueDelivery(manager, creationActivity);
  await recordTaskScheduleOverride(
    manager,
    projectId,
    actorUserId,
    taskEntity.id,
    persistenceInput,
  );

  if (options.recalculate !== false) {
    await recalculateProject(manager, projectId, actorUserId, 'TASK_CREATED');
  }

  const result = { taskId: taskEntity.id };

  await saveRequestResult(manager, scope, retryPayload, result);

  return { ...result, replayed: false };
}
