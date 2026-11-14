import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { UpdateChecklistEntryDto } from '../../dtos/checklists/update-checklist-entry.dto.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';

export async function updateChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  updateChecklistEntryDto: UpdateChecklistEntryDto,
) {
  const entry = requireFound(
    await manager.findOne(Checklist, {
      relations: { task: true, linkedChildTask: true },
      select: {
        task: { id: true, pkid: true },
        linkedChildTask: { id: true, pkid: true },
      },
      where: { id: entryId, project: { id: projectId } },
    }),
  );
  if (entry.deletedAt) throw new DomainError('NOT_FOUND', 404);
  requireManager(
    await requireTaskAccess(manager, projectId, entry.task!.id, userId),
  );
  assertRevision(entry.revision, updateChecklistEntryDto.expectedRevision);
  if (
    (entry.linkedChildTask?.id ?? null) ||
    entry.effectiveStage === 'DONE' ||
    entry.effectiveStage === 'IN_REVIEW'
  )
    throw new DomainError('CHECKLIST_DEFINITION_LOCKED');
  if (
    updateChecklistEntryDto.deleted &&
    (await manager.countBy(ChecklistSubmission, {
      checklistEntry: { id: entryId },
    }))
  )
    throw new DomainError('HISTORICAL_WORK_CANNOT_BE_DELETED');
  await manager.update(
    Checklist,
    { id: entryId },
    {
      title: updateChecklistEntryDto.title,
      description: updateChecklistEntryDto.description,
      rank: updateChecklistEntryDto.rank,
      deletedAt: updateChecklistEntryDto.deleted ? new Date() : undefined,
      revision: entry.revision + 1,
    },
  );
  if (updateChecklistEntryDto.deleted)
    await recalculateProject(manager, projectId, userId, 'CHECKLIST_DELETED');
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.task!.id,
    eventType: updateChecklistEntryDto.deleted
      ? 'CHECKLIST_DELETED'
      : 'CHECKLIST_EDITED',
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    before: {
      title: entry.title,
      description: entry.description,
      rank: entry.rank,
    },
    after: updateChecklistEntryDto,
  });
  return { id: entryId, revision: entry.revision + 1 };
}
