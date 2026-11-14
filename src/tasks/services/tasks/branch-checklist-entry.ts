import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import type { BranchChecklistEntryDto } from '../../dtos/tasks/task-structure.dto.js';
import type { ITaskCreationOptions } from '../../interfaces/task-creation-options.interface.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';
import {
  loadChecklistBranch,
  persistChecklistBranch,
} from './checklist-branch-records.js';

export async function branchChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  branchChecklistEntryDto: BranchChecklistEntryDto,
  options: ITaskCreationOptions = {},
) {
  const context = await loadChecklistBranch(
    manager,
    projectId,
    entryId,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'BRANCH',
    scope: 'CHECKLIST' as const,
    checklistEntryId: entryId,
    idempotencyKey: branchChecklistEntryDto.idempotencyKey,
  };
  const saved = await findSavedRequestResult(
    manager,
    scope,
    branchChecklistEntryDto,
  );
  if (saved !== undefined) {
    if (
      typeof saved !== 'object' ||
      !saved ||
      !('childTaskId' in saved) ||
      typeof saved.childTaskId !== 'string'
    )
      throw new Error('Invalid saved branch');
    await requireTaskAccess(manager, projectId, saved.childTaskId, userId);
    return { ...saved, replayed: true };
  }
  const created = await persistChecklistBranch(
    manager,
    projectId,
    entryId,
    userId,
    branchChecklistEntryDto,
    context,
  );
  const run =
    options.recalculate === false
      ? {}
      : await recalculateProject(
          manager,
          projectId,
          userId,
          'CHECKLIST_BRANCHED',
        );
  for (const activity of created.activities)
    await recordActivityAndQueueDelivery(manager, {
      ...activity,
      metadata: { ...activity.metadata, ...run },
    });
  const result = { childTaskId: created.taskId };
  await saveRequestResult(manager, scope, branchChecklistEntryDto, result);
  return { ...result, replayed: false };
}
