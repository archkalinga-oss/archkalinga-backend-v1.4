import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { NumericEntity } from '../../common/entities/base.entity.js';
import type { TaskDocumentAttachment } from '../../documents/entities/task-document-attachment.entity.js';
import type { TaskDocumentRevision } from '../../documents/entities/task-document-revision.entity.js';
import type { TaskDocument } from '../../documents/entities/task-document.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { ChecklistSubmission } from './checklist-submission.entity.js';

/** One mapped row in checklist_submission_evidence; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'checklist_submission_evidence' })
export class ChecklistSubmissionEvidence extends NumericEntity {
  @Column({ name: 'display_name', type: 'text' })
  displayName!: string;

  @Column({ name: 'file_name', type: 'text', nullable: true })
  fileName!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  @ManyToOne('Project', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'project_pkid' })
  project?: Relation<Project>;

  @ManyToOne('ChecklistSubmission', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'submission_pkid' })
  submission?: Relation<ChecklistSubmission>;

  @ManyToOne('TaskDocumentAttachment', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'attachment_pkid' })
  attachment?: Relation<TaskDocumentAttachment> | null;

  @ManyToOne('TaskDocumentRevision', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'definition_revision_pkid' })
  definitionRevision?: Relation<TaskDocumentRevision>;

  /** Writable relationship; its UUID identifier above is a read-only projection. */
  @ManyToOne('TaskDocument', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'document_pkid' })
  document?: Relation<TaskDocument>;
}
