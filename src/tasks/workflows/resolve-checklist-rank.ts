import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { requireTaskAccess } from '../queries/shared/access.js';
import type { ChecklistEntryRow } from '../interfaces/checklist-entry-row.js';
import type { ChecklistActionDto } from '../dtos/checklists/checklist-action.dto.js';

/** Called inside the actor/project-locked workflow transaction. Rank is shared
 * by the column; parent task lists retain the relative order of their cards. */
export async function resolveChecklistRank(
  manager: EntityManager,
  projectId: string,
  entry: ChecklistEntryRow,
  input: ChecklistActionDto,
  statusId: string,
  userId: string,
): Promise<number> {
  if (input.rank !== undefined && input.placement !== undefined)
    throw new DomainError('AMBIGUOUS_PLACEMENT');
  if (input.action === 'PLACE' && input.rank === undefined && !input.placement)
    throw new DomainError('PLACEMENT_AUTHORITY_REQUIRED', 403);
  if (!input.placement) return input.rank ?? entry.rank;
  const entries = await queryRows<{
    id: string;
    task_id: string;
    rank: number;
  }>(
    manager,
    `select c.id,c.task_id,c.rank from checklists_uuid_rows c
     join tasks_uuid_rows t on t.id=c.task_id and t.project_id=c.project_id
     where c.project_id=$1 and c.status_id=$2 and c.deleted_at is null
       and t.deleted_at is null and c.linked_child_task_id is null and c.id<>$3
     order by c.rank,c.id`,
    [projectId, statusId, entry.id],
  );
  const beforeId = input.placement.beforeItemId;
  const index =
    beforeId === null
      ? entries.length
      : entries.findIndex((row) => row.id === beforeId);
  if (index < 0) throw new DomainError('NOT_FOUND', 404);
  if (beforeId !== null) {
    const neighbor = requireFound(entries[index]);
    await requireTaskAccess(manager, projectId, neighbor.task_id, userId);
  }
  entries.splice(index, 0, {
    id: entry.id,
    task_id: entry.task_id,
    rank: index,
  });
  const changed = entries.flatMap((sibling, rank) =>
    sibling.id !== entry.id && sibling.rank !== rank
      ? [{ id: sibling.id, rank }]
      : [],
  );
  if (changed.length)
    await manager.query(
      `update checklists c set rank=v.rank,revision=c.revision+1,updated_at=now()
       from unnest($1::uuid[],$2::integer[]) as v(id,rank)
       where c.id=v.id`,
      [changed.map((row) => row.id), changed.map((row) => row.rank)],
    );
  return index;
}
