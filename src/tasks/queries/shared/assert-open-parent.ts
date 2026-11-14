import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { Task } from '../../entities/task.entity.js';
import { loadProjectProgress } from '../tasks/calculate-project-progress.js';

export async function assertOpenParent(
  manager: EntityManager,
  projectId: string,
  taskId: string,
): Promise<void> {
  const progress = await loadProjectProgress(manager, projectId);
  let current: string | null = taskId;
  const seen = new Set<string>();
  while (current) {
    if (seen.has(current)) throw new DomainError('HIERARCHY_CYCLE');
    seen.add(current);
    if (progress.tasks.get(current)?.stage === 'DONE')
      throw new DomainError('REOPEN_BEFORE_STRUCTURE_CHANGE');
    const row: Task = requireFound(
      await manager.findOne(Task, {
        where: { id: current, project: { id: projectId } },
        relations: { parentTask: true },
        select: { pkid: true, id: true, parentTask: { pkid: true, id: true } },
      }),
    );
    current = row.parentTask?.id ?? null;
  }
}
