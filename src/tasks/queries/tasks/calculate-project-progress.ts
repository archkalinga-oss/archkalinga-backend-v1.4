import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { ChecklistStage } from '../../enums/checklist-stage.js';
import { computeProjectProgress } from '../../rules/tasks/progress-rollup.js';

export async function loadProjectProgress(
  manager: EntityManager,
  projectId: string,
) {
  const tasks = (
    await manager.find(Task, {
      where: { project: { id: projectId }, deletedAt: IsNull() },
      relations: { parentTask: true },
      select: { pkid: true, id: true, parentTask: { pkid: true, id: true } },
    })
  ).map((row) => ({ id: row.id, parentId: row.parentTask?.id ?? null }));
  const entries = (
    await manager.find(Checklist, {
      where: { project: { id: projectId }, deletedAt: IsNull() },
      relations: { task: true, linkedChildTask: true },
      select: {
        pkid: true,
        id: true,
        effectiveStage: true,
        task: { pkid: true, id: true },
        linkedChildTask: { pkid: true, id: true },
      },
    })
  ).map((row) => ({
    id: row.id,
    taskId: requireFound(row.task).id,
    stage: row.effectiveStage as ChecklistStage | null,
    branchedTaskId: row.linkedChildTask?.id ?? null,
  }));
  return computeProjectProgress(tasks, entries);
}
