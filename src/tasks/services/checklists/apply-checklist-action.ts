import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { RequestResultScope } from '../../../common/request-deduplication/interfaces/request-result-scope.js';
import { findSavedRequestResult } from '../../../common/request-deduplication/saved-request-results.js';
import type { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import {
  lockChecklistEntry,
  readChecklistEntry,
} from '../../queries/checklists/read-checklist-entry.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { decideChecklistAction } from '../../rules/checklists/decide-checklist-action.js';
import {
  applySubmissionTransition,
  loadChecklistActionHistory,
  saveChecklistTransition,
} from './checklist-action-records.js';
import {
  completeChecklistAction,
  replayChecklistAction,
} from './checklist-action-response.js';
import { resolveChecklistRank } from './resolve-checklist-rank.js';

export async function applyChecklistAction(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  checklistActionDto: ChecklistActionDto,
) {
  await lockChecklistEntry(manager, projectId, entryId);
  const entry = await readChecklistEntry(manager, projectId, entryId);
  const access = await requireTaskAccess(
    manager,
    projectId,
    entry.taskId,
    userId,
  );
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    operationName: checklistActionDto.action,
    scope: 'CHECKLIST',
    checklistEntryId: entryId,
    idempotencyKey: checklistActionDto.idempotencyKey,
  };
  const context = {
    projectId,
    entryId,
    userId,
    input: checklistActionDto,
    entry,
    scope,
  };
  const saved = await findSavedRequestResult(
    manager,
    scope,
    checklistActionDto,
  );
  if (saved !== undefined)
    return replayChecklistAction(manager, context, saved);
  assertRevision(entry.revision, checklistActionDto.expectedRevision);
  if (entry.linkedChildTaskId)
    throw new DomainError('BRANCHED_SOURCE_NOT_EXECUTABLE');
  const { attempts, statuses } = await loadChecklistActionHistory(
    manager,
    projectId,
    entryId,
  );
  const transition = decideChecklistAction(
    entry,
    checklistActionDto,
    attempts,
    statuses,
    access,
  );
  const submissionId = await applySubmissionTransition(
    manager,
    projectId,
    entryId,
    userId,
    checklistActionDto,
    attempts,
    transition.attemptAction,
  );
  const rank = await resolveChecklistRank(
    manager,
    projectId,
    entry,
    checklistActionDto,
    transition.statusId,
    userId,
  );
  const current = await saveChecklistTransition(
    manager,
    projectId,
    entryId,
    rank,
    transition.statusId,
    transition.stage,
  );
  return completeChecklistAction(
    manager,
    context,
    current,
    transition,
    submissionId,
  );
}
