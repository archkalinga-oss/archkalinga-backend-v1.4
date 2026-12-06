import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import { saveRequestResult } from '../../../common/request-deduplication/saved-request-results.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { publicTaskFields } from '../../queries/tasks/public-task-fields.js';
import { readSubmittedTask } from '../../queries/tasks/read-submitted-task.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';
import { changeTaskReporteeFromMembership } from './change-task-reportee-from-membership.js';

import type { EntityManager } from 'typeorm';
import type { ITaskFormOperationContext } from '../../interfaces/task-form-operation-context.interface.js';
import type { ITaskPersistenceChanges } from '../../interfaces/task-persistence-changes.interface.js';

export async function completeTaskSubmission(
  manager: EntityManager,
  formOperationContext: ITaskFormOperationContext,
  retryPayload: unknown,
  persistenceChanges: ITaskPersistenceChanges,
) {
  const { taskSelections, scope: retryScope, eventType } = formOperationContext;
  const { projectId, actorUserId } = retryScope;
  const {
    taskId,
    checklistCount,
    activities: pendingActivities,
  } = persistenceChanges;
  if (taskSelections.reporteeMembershipId !== undefined)
    await changeTaskReporteeFromMembership(
      manager,
      projectId,
      taskId,
      taskSelections.reporteeMembershipId,
    );
  const scheduleRun = await recalculateProject(
    manager,
    projectId,
    actorUserId,
    eventType,
  );
  const receipt = { taskId, runId: scheduleRun.runId };
  await saveRequestResult(manager, retryScope, retryPayload, receipt);
  for (const activity of pendingActivities)
    await recordActivityAndQueueDelivery(manager, activity);
  await recordActivityAndQueueDelivery(manager, {
    actorUserId,
    projectId,
    taskId,
    eventType,
    resourceType: 'TASK',
    resourceId: taskId,
    after: publicTaskFields(
      requireFound(await findTaskByPublicId(manager, projectId, taskId)),
    ),
    metadata: {
      ...scheduleRun,
      checklistCount,
      ...(taskSelections.manualScheduleReason
        ? { reason: taskSelections.manualScheduleReason }
        : {}),
    },
  });
  return {
    receipt,
    current: await readSubmittedTask(
      manager,
      projectId,
      taskId,
      actorUserId,
      taskSelections.reporteeMembershipId !== undefined,
    ),
    replayed: false,
  };
}
