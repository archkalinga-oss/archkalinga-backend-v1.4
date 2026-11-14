import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import type { ReopenTaskDto } from '../../dtos/tasks/task-structure.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { findTaskAncestors } from '../../queries/shared/task-ancestors.js';
import { applyChecklistAction } from '../checklists/apply-checklist-action.js';

export async function reopenTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  reopenTaskDto: ReopenTaskDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  if (!reopenTaskDto.note?.trim())
    throw new DomainError('REOPEN_REASON_REQUIRED', 400);
  const scope = {
    projectId,
    taskId,
    actorUserId: userId,
    operationName: 'REOPEN_TASK',
    scope: 'TASK' as const,
    idempotencyKey: reopenTaskDto.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, reopenTaskDto);
  if (replay !== undefined) return replay;
  if (
    new Set(reopenTaskDto.items.map((item) => item.itemId)).size !==
    reopenTaskDto.items.length
  )
    throw new DomainError('DUPLICATE_ITEM', 400);
  for (const item of reopenTaskDto.items) {
    const entry = requireFound(
      await manager.findOne(Checklist, {
        where: { id: item.itemId, project: { id: projectId } },
        relations: { task: true },
        select: { task: { pkid: true, id: true } },
      }),
    );
    const ancestors = await findTaskAncestors(
      manager,
      projectId,
      requireFound(entry.task).id,
    );
    if (!ancestors.some((parent) => parent.id === taskId))
      throw new DomainError('ITEM_OUTSIDE_TASK', 400);
    await applyChecklistAction(manager, projectId, item.itemId, userId, {
      action: 'REOPEN',
      note: reopenTaskDto.note.trim(),
      expectedRevision: item.expectedRevision,
      idempotencyKey: `${reopenTaskDto.idempotencyKey}:${item.itemId}`,
    });
  }
  const result = {
    taskId,
    reopenedItemIds: reopenTaskDto.items.map((item) => item.itemId),
  };
  await saveRequestResult(manager, scope, reopenTaskDto, result);
  return result;
}
