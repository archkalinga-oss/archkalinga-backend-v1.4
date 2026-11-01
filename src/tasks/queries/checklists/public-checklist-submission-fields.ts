import type { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicChecklistSubmissionFields(row: ChecklistSubmission) {
  return {
    id: row.id,
    attemptNumber: row.attemptNumber,
    note: row.note,
    outcome: row.outcome,
    decidedAt: row.decidedAt,
    decisionReason: row.decisionReason,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    submittedByUserId: requireFound(row.submittedBy).id,
    decidedByUserId: row.decidedBy?.id ?? null,
    checklistEntryId: requireFound(row.checklistEntry).id,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const checklistSubmissionResponseRelations = {
  relations: {
    project: true,
    submittedBy: true,
    decidedBy: true,
    checklistEntry: true,
  },
  select: {
    project: { id: true, pkid: true },
    submittedBy: { id: true, pkid: true },
    decidedBy: { id: true, pkid: true },
    checklistEntry: { id: true, pkid: true },
  },
} as const;
