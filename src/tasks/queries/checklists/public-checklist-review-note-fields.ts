import { requireFound } from '../../../common/errors/domain-error.js';
import type { ChecklistReviewNote } from '../../entities/checklist-review-note.entity.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicChecklistReviewNoteFields(row: ChecklistReviewNote) {
  return {
    id: row.id,
    noteId: row.noteId,
    revisionNumber: row.revisionNumber,
    body: row.body,
    deleted: row.deleted,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    authorUserId: requireFound(row.author).id,
    submissionId: requireFound(row.submission).id,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const checklistReviewNoteResponseRelations = {
  relations: { project: true, author: true, submission: true },
  select: {
    project: { id: true, pkid: true },
    author: { id: true, pkid: true },
    submission: { id: true, pkid: true },
  },
} as const;
