import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { queryRows } from '../../../database/query.js';
import type { ReopenTaskDto } from '../../dtos/structure/task-structure.dto.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { applyChecklistAction } from '../../workflows/apply-checklist-action.js';

export async function reopenTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: ReopenTaskDto,
) {
  await requireTaskAccess(manager, projectId, taskId, userId);
  const scope = {
    projectId,
    taskId,
    actorUserId: userId,
    operationName: 'REOPEN_TASK',
    scope: 'TASK' as const,
    idempotencyKey: input.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, input);
  if (replay !== undefined) return replay;
  if (
    new Set(input.items.map((item) => item.itemId)).size !== input.items.length
  )
    throw new DomainError('DUPLICATE_ITEM', 400);
  for (const item of input.items) {
    const entry = requireFound(
      (
        await queryRows<{ task_id: string }>(
          manager,
          'select task_id from checklists_uuid_rows where id=$1 and project_id=$2',
          [item.itemId, projectId],
        )
      )[0],
    );
    const ancestors = await queryRows<{ id: string }>(
      manager,
      `with recursive parents as (select id,parent_task_id,array[id] as path from tasks_uuid_rows where id=$1 and project_id=$2
 union all select t.id,t.parent_task_id,p.path||t.id from tasks_uuid_rows t join parents p on t.id=p.parent_task_id where t.project_id=$2 and not t.id=any(p.path)) select id from parents`,
      [entry.task_id, projectId],
    );
    if (!ancestors.some((parent) => parent.id === taskId))
      throw new DomainError('ITEM_OUTSIDE_TASK', 400);
    await applyChecklistAction(manager, projectId, item.itemId, userId, {
      action: 'REOPEN',
      expectedRevision: item.expectedRevision,
      idempotencyKey: `${input.idempotencyKey}:${item.itemId}`,
    });
  }
  const result = {
    taskId,
    reopenedItemIds: input.items.map((item) => item.itemId),
  };
  await saveRequestResult(manager, scope, input, result);
  return result;
}
