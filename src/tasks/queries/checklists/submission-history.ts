import {
  publicChecklistSubmissionFields,
  checklistSubmissionResponseRelations,
} from './public-checklist-submission-fields.js';
import {
  publicChecklistReviewNoteFields,
  checklistReviewNoteResponseRelations,
} from './public-checklist-review-note-fields.js';
import type { EntityManager } from 'typeorm';
import { Checklist } from '../../entities/checklist.entity.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { ChecklistReviewNote } from '../../entities/checklist-review-note.entity.js';
import { queryRows } from '../../../database/query.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { requireTaskAccess } from '../shared/access.js';
import type {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from '../../dtos/checklists/checklist-history.dto.js';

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
  return queryRows<{
    id: string;
    projectId: string;
    submissionId: string;
    documentId: string;
    attachmentId: string | null;
    definitionRevisionId: string;
    displayName: string;
    fileName: string | null;
    createdAt: Date;
    fileAvailable: boolean;
  }>(
    manager,
    `select e.id,e.project_id as "projectId",e.submission_id as "submissionId",e.document_id as "documentId",e.attachment_id as "attachmentId",e.definition_revision_id as "definitionRevisionId",e.display_name as "displayName",e.file_name as "fileName",e.created_at as "createdAt",(e.attachment_id is not null and a.tombstoned_at is null and d.deleted_at is null) as "fileAvailable" from checklist_submission_evidence_uuid_rows e join task_documents_uuid_rows d on d.id=e.document_id left join task_document_attachments_uuid_rows a on a.id=e.attachment_id where e.submission_id=$1 order by e.created_at,e.id limit $2 offset $3`,
    [id, page.limit, page.offset],
  );
}

async function notePage(
  manager: EntityManager,
  id: string,
  page: SubmissionHistoryListDto,
) {
  const notes = await manager.find(ChecklistReviewNote, {
    ...checklistReviewNoteResponseRelations,
    where: { submission: { id: id } },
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
      return {
        ...details,
        checklistItemId: checklistEntryId,
        evidence: await evidencePage(manager, submission.id, {
          offset: 0,
          limit: 100,
        }),
        notes: await notePage(manager, submission.id, {
          offset: 0,
          limit: 100,
        }),
      };
    }),
  );
}
