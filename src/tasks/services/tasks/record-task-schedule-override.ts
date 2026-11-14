import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';

export async function recordTaskScheduleOverride(
  manager: EntityManager,
  projectId: string,
  userId: string,
  taskId: string,
  input: ITaskPersistenceInput,
): Promise<void> {
  if (!input.manualStartDate && !input.manualFinishDate) {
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
      manualStartDate: input.manualStartDate ?? null,
      manualFinishDate: input.manualFinishDate ?? null,
    },
    metadata: {
      reason: input.manualScheduleReason,
    },
  });
}
