import type { EntityManager } from 'typeorm';
import { recordTaskScheduleOverride } from '../../helpers/creation/record-task-schedule-override.js';
import { validateTaskClassifications } from '../../helpers/creation/validate-task-classifications.js';
import { validateTaskDependencies } from '../../helpers/creation/validate-task-dependencies.js';
import { validateTaskInputAliases } from '../../helpers/creation/validate-task-input-aliases.js';
import { readSavedRequestId } from '../../helpers/shared/read-saved-request-id.js';
import { buildTaskRequest } from '../../rules/build-task-request.js';

import type { RequestResultScope } from '../../../common/request-deduplication/interfaces/request-result-scope.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import {
  hasPermission,
  requireManager,
  requireProjectAccess,
  requireTaskAccess,
  validateAssignees,
} from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.ts';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.ts';
import { publicTaskFields } from '../../queries/tasks/public-task-fields.js';
import { DatabaseTaskWriter } from './database-task-writer.js';

import { recalculateProject } from '../scheduling/recalculate-project.js';

/** Writes the task portion of a wizard submission using the caller transaction. */
export async function writeSubmissionTask(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskRecordInput,
  options: { recalculate?: boolean } = {},
): Promise<{ taskId: string; replayed: boolean }> {
  const access = await requireProjectAccess(manager, projectId, userId);

  validateTaskInputAliases(input);

  const userIds =
    input.assignedMembers?.map((member) => member.userId) ??
    (await resolveMemberships(
      manager,
      projectId,
      input.assigneeMembershipIds ?? [],
    ));

  const request = buildTaskRequest(input, userIds);

  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    scope: 'PROJECT',
    operationName: 'CREATE_TASK',
    idempotencyKey: input.idempotencyKey,
  };

  const saved = await findSavedRequestResult(manager, scope, request);

  if (saved !== undefined) {
    const taskId = readSavedRequestId(
      saved,
      'taskId',
      'Invalid saved task result',
    );

    await requireTaskAccess(manager, projectId, taskId, userId);

    return { taskId, replayed: true };
  }

  if (input.parentTaskId) {
    requireManager(
      await requireTaskAccess(manager, projectId, input.parentTaskId, userId),
    );

    await assertOpenParent(manager, projectId, input.parentTaskId);
  } else if (!hasPermission(access.permissions, 'tasks.create')) {
    throw new DomainError('TASK_CREATION_FORBIDDEN', 403);
  }

  await validateAssignees(manager, projectId, userIds);
  await validateTaskClassifications(manager, projectId, input);
  await validateTaskDependencies(manager, projectId, userId, input);

  const task = await new DatabaseTaskWriter().createTask(manager, {
    projectId,
    actorUserId: userId,
    input,
    assigneeUserIds: userIds,
  });

  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: task.id,
    eventType: 'TASK_CREATED',
    resourceType: 'TASK',
    resourceId: task.id,
    after: publicTaskFields(task),
    metadata: {
      manualScheduleReason: input.manualScheduleReason ?? null,
    },
  });

  await recordTaskScheduleOverride(manager, projectId, userId, task.id, input);

  if (options.recalculate !== false) {
    await recalculateProject(manager, projectId, userId, 'TASK_CREATED');
  }

  const result = { taskId: task.id };

  await saveRequestResult(manager, scope, request, result);

  return { ...result, replayed: false };
}
