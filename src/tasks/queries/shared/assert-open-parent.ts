import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';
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
    const row: { parent_task_id: string | null } = requireFound(
      (
        await queryRows<{ parent_task_id: string | null }>(
          manager,
          'select parent_task_id from tasks_uuid_rows where id=$1 and project_id=$2',
          [current, projectId],
        )
      )[0],
    );
    current = row.parent_task_id;
  }
}
