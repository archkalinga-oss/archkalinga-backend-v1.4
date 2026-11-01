import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';

export async function recordTaskScheduleOverride(
  manager: EntityManager,
  projectId: string,
  userId: string,
  taskId: string,
  input: TaskRecordInput,
): Promise<void> {
  if (!input.plannedStartDate && !input.plannedEndDate) {
    return;
  }

  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'SCHEDULE_OVERRIDE_CHANGED',
    resourceType: 'TASK',
    resourceId: taskId,
    after: {
      manualStartDate: input.plannedStartDate ?? null,
      manualFinishDate: input.plannedEndDate ?? null,
    },
    metadata: {
      reason: input.manualScheduleReason,
    },
  });
}
