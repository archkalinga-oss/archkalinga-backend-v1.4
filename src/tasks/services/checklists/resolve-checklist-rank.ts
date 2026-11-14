import type { EntityManager } from 'typeorm';
import { IsNull, Not } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { IChecklistSnapshot } from '../../interfaces/checklist-snapshot.interface.js';
import { requireTaskAccess } from '../../queries/shared/access.js';

/** Called inside the actor/project-locked workflow transaction. Rank is shared
 * by the column; parent task lists retain the relative order of their cards. */
export async function resolveChecklistRank(
  manager: EntityManager,
  projectId: string,
  entry: IChecklistSnapshot,
  checklistActionDto: ChecklistActionDto,
  statusId: string,
  userId: string,
): Promise<number> {
  if (
    checklistActionDto.rank !== undefined &&
    checklistActionDto.placement !== undefined
  )
    throw new DomainError('AMBIGUOUS_PLACEMENT');
  if (
    checklistActionDto.action === 'PLACE' &&
    checklistActionDto.rank === undefined &&
    !checklistActionDto.placement
  )
    throw new DomainError('PLACEMENT_AUTHORITY_REQUIRED', 403);
  if (!checklistActionDto.placement)
    return checklistActionDto.rank ?? entry.rank;
  const entries = (
    await manager.find(Checklist, {
      where: {
        project: { id: projectId },
        status: { id: statusId },
        deletedAt: IsNull(),
        linkedChildTask: IsNull(),
        id: Not(entry.id),
        task: { project: { id: projectId }, deletedAt: IsNull() },
      },
      relations: { task: true },
      select: {
        pkid: true,
        id: true,
        rank: true,
        task: { pkid: true, id: true },
      },
      order: { rank: 'ASC', id: 'ASC' },
    })
  ).map((row) => ({
    id: row.id,
    taskId: requireFound(row.task).id,
    rank: row.rank,
  }));
  const beforeId = checklistActionDto.placement.beforeItemId;
  const index =
    beforeId === null
      ? entries.length
      : entries.findIndex((row) => row.id === beforeId);
  if (index < 0) throw new DomainError('NOT_FOUND', 404);
  if (beforeId !== null) {
    const neighbor = requireFound(entries[index]);
    await requireTaskAccess(manager, projectId, neighbor.taskId, userId);
  }
  entries.splice(index, 0, {
    id: entry.id,
    taskId: entry.taskId,
    rank: index,
  });
  const changed = entries.flatMap((sibling, rank) =>
    sibling.id !== entry.id && sibling.rank !== rank
      ? [{ id: sibling.id, rank }]
      : [],
  );
  for (const sibling of changed)
    await manager
      .createQueryBuilder()
      .update(Checklist)
      .set({
        rank: sibling.rank,
        revision: () => 'revision + 1',
        updatedAt: () => 'CURRENT_TIMESTAMP',
      })
      .where({ id: sibling.id })
      .execute();
  return index;
}
