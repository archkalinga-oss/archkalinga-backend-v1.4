import type { EntityManager } from 'typeorm';

/** Freeze exact current definition and latest available file; fileless attempts remain legitimate. */
export async function captureSubmissionEvidence(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  submissionId: string,
): Promise<void> {
  await manager.query(
    `insert into checklist_submission_evidence(project_pkid,submission_pkid,document_pkid,definition_revision_pkid,display_name,attachment_pkid,file_name)
 select p.pkid,s.pkid,d.pkid,r.pkid,r.name,a.pkid,a.file_name from task_documents d
 join projects p on p.pkid=d.project_pkid
 join checklist_entries e on e.pkid=d.checklist_entry_pkid
 join checklist_submissions s on s.id=$3 and s.checklist_entry_pkid=e.pkid
 join task_document_revisions r on r.pkid=d.current_revision_pkid
 left join lateral(select pkid,file_name from task_document_attachments where document_pkid=d.pkid and tombstoned_at is null order by version_number desc limit 1) a on true
 where p.id=$1 and e.id=$2 and d.deleted_at is null`,
    [projectId, entryId, submissionId],
  );
}
