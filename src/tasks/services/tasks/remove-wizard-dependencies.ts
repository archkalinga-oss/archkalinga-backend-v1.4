import type { EntityManager } from 'typeorm';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import {
  assertScheduleEditable,
  requireScheduleAdmin,
  scheduleTargetAccess,
} from '../../queries/scheduling/schedule-access.js';
import { requireManager } from '../../queries/shared/access.js';

/** Keep dependency removal authorization identical to the standalone action. */
export async function removeWizardChecklistDependencies(
  manager: EntityManager,
  projectId: string,
  userId: string,
  entryPkid: number,
  internalTaskId?: string,
): Promise<void> {
  const edges = await manager.find(ChecklistDependency, {
    where: [
      {
        predecessor: {
          pkid: entryPkid,
          ...(internalTaskId ? { task: { id: internalTaskId } } : {}),
        },
        ...(internalTaskId
          ? { successor: { task: { id: internalTaskId } } }
          : {}),
      },
      {
        successor: {
          pkid: entryPkid,
          ...(internalTaskId ? { task: { id: internalTaskId } } : {}),
        },
        ...(internalTaskId
          ? { predecessor: { task: { id: internalTaskId } } }
          : {}),
      },
    ],
    relations: { successor: true },
    select: { successor: { id: true, pkid: true } },
  });
  if (edges.length) await requireScheduleAdmin(manager, projectId, userId);
  for (const edge of edges) {
    const id = edge.successor!.id;
    requireManager(
      await scheduleTargetAccess(manager, projectId, 'checklist', id, userId),
    );
    await assertScheduleEditable(manager, projectId, 'checklist', id);
    await manager.delete(ChecklistDependency, { id: edge.id });
  }
}

export async function removeWizardTaskDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  taskPkid: number,
): Promise<void> {
  const edges = await manager.find(TaskDependency, {
    where: { successor: { pkid: taskPkid } },
  });
  if (edges.length) {
    await requireScheduleAdmin(manager, projectId, userId);
    await assertScheduleEditable(manager, projectId, 'task', taskId);
    for (const edge of edges)
      await manager.delete(TaskDependency, { id: edge.id });
  }
}
