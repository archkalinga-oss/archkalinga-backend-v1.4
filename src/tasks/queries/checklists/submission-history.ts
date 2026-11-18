import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from '../../dtos/checklists/checklist-history.dto.js';
import { ChecklistReviewNote } from '../../entities/checklist-review-note.entity.js';
import { ChecklistSubmissionEvidence } from '../../entities/checklist-submission-evidence.entity.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { requireTaskAccess } from '../shared/access.js';
import {
  checklistReviewNoteResponseRelations,
  publicChecklistReviewNoteFields,
} from './public-checklist-review-note-fields.js';
import {
  checklistSubmissionResponseRelations,
  publicChecklistSubmissionFields,
} from './public-checklist-submission-fields.js';

async function authorizeHistory(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  submissionId?: string,
) {
  const entry = requireFound(
    await manager.findOne(Checklist, {
      relations: { task: true },
      select: { task: { id: true, pkid: true } },
      where: { id: entryId, project: { id: projectId } },
    }),
  );
  await requireTaskAccess(manager, projectId, entry.task!.id, userId);
  if (submissionId)
    requireFound(
      await manager.findOneBy(ChecklistSubmission, {
        id: submissionId,
        checklistEntry: { id: entryId },
        project: { id: projectId },
      }),
    );
}

async function evidencePage(
  manager: EntityManager,
  id: string,
  page: SubmissionHistoryListDto,
) {
  const rows = await manager.find(ChecklistSubmissionEvidence, {
    where: { submission: { id } },
    relations: {
      project: true,
      submission: true,
      document: true,
      attachment: true,
      definitionRevision: true,
    },
    select: {
      project: { pkid: true, id: true },
      submission: { pkid: true, id: true },
      document: { pkid: true, id: true, deletedAt: true },
      attachment: { pkid: true, id: true, tombstonedAt: true },
      definitionRevision: { pkid: true, id: true },
    },
    order: { createdAt: 'ASC', id: 'ASC' },
    take: page.limit,
    skip: page.offset,
  });
  return rows.map((row) => ({
    id: row.id,
    projectId: requireFound(row.project).id,
    submissionId: requireFound(row.submission).id,
    documentId: requireFound(row.document).id,
    attachmentId: row.attachment?.id ?? null,
    definitionRevisionId: requireFound(row.definitionRevision).id,
    displayName: row.displayName,
    fileName: row.fileName,
    createdAt: row.createdAt,
    fileAvailable: Boolean(
      row.attachment &&
      !row.attachment.tombstonedAt &&
      !row.document?.deletedAt,
    ),
  }));
}

async function notePage(
  manager: EntityManager,
  id: string,
  page: SubmissionHistoryListDto,
) {
  const notes = await manager.find(ChecklistReviewNote, {
    ...checklistReviewNoteResponseRelations,
    where: { submission: { id } },
    order: { createdAt: 'ASC', id: 'ASC' },
    skip: page.offset,
    take: page.limit,
  });
  return notes.map(publicChecklistReviewNoteFields);
}

export async function submissionHistory(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  submissionId: string,
  kind: string,
  userId: string,
  page: SubmissionHistoryListDto,
) {
  if (kind !== 'evidence' && kind !== 'notes')
    throw new DomainError('INVALID_HISTORY_KIND', 400);
  await authorizeHistory(manager, projectId, entryId, userId, submissionId);
  return kind === 'evidence'
    ? evidencePage(manager, submissionId, page)
    : notePage(manager, submissionId, page);
}

export async function listChecklistSubmissions(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  page: ChecklistSubmissionListDto,
) {
  await authorizeHistory(manager, projectId, entryId, userId);
  const submissions = await manager.find(ChecklistSubmission, {
    ...checklistSubmissionResponseRelations,
    where: { project: { id: projectId }, checklistEntry: { id: entryId } },
    order: { attemptNumber: 'DESC' },
    skip: page.offset,
    take: page.limit,
  });
  return Promise.all(
    submissions.map(async (submission) => {
      const { checklistEntryId, ...details } =
        publicChecklistSubmissionFields(submission);
      const evidence = await evidencePage(manager, submission.id, {
        offset: 0,
        limit: 101,
      });
      const notes = await notePage(manager, submission.id, {
        offset: 0,
        limit: 101,
      });
      return {
        ...details,
        checklistItemId: checklistEntryId,
        evidence: evidence.slice(0, 100),
        notes: notes.slice(0, 100),
        evidencePage: {
          limit: 100,
          nextOffset: evidence.length > 100 ? 100 : null,
        },
        notesPage: { limit: 100, nextOffset: notes.length > 100 ? 100 : null },
      };
    }),
  );
}
