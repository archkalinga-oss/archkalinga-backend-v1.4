import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type { ReviewNoteDto } from '../../dtos/checklists/update-checklist-entry.dto.js';
import { ChecklistReviewNote } from '../../entities/checklist-review-note.entity.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import {
  checklistReviewNoteResponseRelations,
  publicChecklistReviewNoteFields,
} from '../../queries/checklists/public-checklist-review-note-fields.js';
import { requireTaskAccess } from '../../queries/shared/access.js';

export async function saveReviewNote(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  reviewNoteDto: ReviewNoteDto,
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
  const access = await requireTaskAccess(
    manager,
    projectId,
    entry.task!.id,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'REVIEW_NOTE',
    scope: 'CHECKLIST' as const,
    checklistEntryId: entryId,
    idempotencyKey: reviewNoteDto.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, reviewNoteDto);
  if (replay !== undefined) return replay;
  if (!access.isReportee)
    throw new DomainError('CURRENT_REPORTEE_REQUIRED', 403);
  assertRevision(entry.revision, reviewNoteDto.expectedRevision);
  if (
    entry.effectiveStage !== 'IN_REVIEW' ||
    (entry.linkedChildTask?.id ?? null)
  )
    throw new DomainError('ACTIVE_REVIEW_REQUIRED');
  const attempt = requireFound(
    await manager.findOneBy(ChecklistSubmission, {
      checklistEntry: { id: entryId },
      outcome: 'PENDING',
    }),
  );
  const noteId = reviewNoteDto.noteId ?? randomUUID();
  let revisionNumber = 1;
  if (reviewNoteDto.noteId) {
    const prior = requireFound(
      await manager.findOne(ChecklistReviewNote, {
        select: {
          project: { id: true, pkid: true },
          submission: { id: true, pkid: true },
          author: { id: true, pkid: true },
        },
        relations: { project: true, submission: true, author: true },
        where: { noteId, submission: { id: attempt.id } },
        order: { revisionNumber: 'DESC' },
      }),
    );
    revisionNumber = prior.revisionNumber + 1;
  }
  const savedNote = await manager.save(
    ChecklistReviewNote,
    manager.create(ChecklistReviewNote, {
      project: {
        pkid: requireFound(
          await manager.findOne(Project, {
            select: { id: true, pkid: true },
            where: { id: projectId },
          }),
        ).pkid,
      },
      submission: {
        pkid: requireFound(
          await manager.findOneBy(ChecklistSubmission, {
            id: attempt.id,
            project: { id: projectId },
          }),
        ).pkid,
      },
      noteId,
      revisionNumber,
      author: {
        pkid: requireFound(
          await manager.findOne(User, {
            select: { id: true, pkid: true },
            where: { id: userId },
          }),
        ).pkid,
      },
      body: reviewNoteDto.body,
    }),
  );
  const note = requireFound(
    await manager.findOne(ChecklistReviewNote, {
      ...checklistReviewNoteResponseRelations,
      where: { id: savedNote.id },
    }),
  );
  await manager.update(
    Checklist,
    { id: entryId },
    { revision: entry.revision + 1 },
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.task!.id,
    eventType: 'REVIEW_NOTE_REVISED',
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    metadata: { noteRevisionId: note.id },
  });
  const response = publicChecklistReviewNoteFields(note);
  await saveRequestResult(manager, scope, reviewNoteDto, response);
  return response;
}
