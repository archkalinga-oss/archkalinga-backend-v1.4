import { IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskDocumentAttachment } from '../../../documents/entities/task-document-attachment.entity.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import { ChecklistSubmissionEvidence } from '../../entities/checklist-submission-evidence.entity.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';

/** Freeze exact current definition and latest available file; fileless attempts remain legitimate. */
export async function captureSubmissionEvidence(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  submissionId: string,
): Promise<void> {
  const submission = requireFound(
    await manager.findOne(ChecklistSubmission, {
      where: { id: submissionId, checklistEntry: { id: entryId } },
      select: { id: true, pkid: true },
    }),
  );
  const documents = await manager.find(TaskDocument, {
    where: {
      project: { id: projectId },
      checklistEntry: { id: entryId },
      deletedAt: IsNull(),
    },
    relations: { project: true, currentRevision: true },
    select: {
      id: true,
      pkid: true,
      project: { id: true, pkid: true },
      currentRevision: { id: true, pkid: true, name: true },
    },
  });
  for (const document of documents) {
    if (!document.currentRevision) continue;
    const attachment = await manager.findOne(TaskDocumentAttachment, {
      where: { document: { id: document.id }, tombstonedAt: IsNull() },
      select: { id: true, pkid: true, fileName: true, versionNumber: true },
      order: { versionNumber: 'DESC' },
    });
    const evidence = new ChecklistSubmissionEvidence();
    evidence.project = document.project;
    evidence.submission = submission;
    evidence.document = document;
    evidence.definitionRevision = document.currentRevision;
    evidence.displayName = document.currentRevision.name;
    evidence.attachment = attachment;
    evidence.fileName = attachment?.fileName ?? null;
    await manager.save(evidence);
  }
}
