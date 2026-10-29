import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from '../../projects/entities/project.entity.js';
import type { TaskDocument } from './task-document.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in task_document_attachments; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'task_document_attachments' })
export class TaskDocumentAttachment extends NumericEntity {
  @Column({ name: 'version_number', type: 'integer' })
  versionNumber!: number;

  @Column({ name: 'storage_key', type: 'text' })
  storageKey!: string;

  @Column({ name: 'file_name', type: 'text' })
  fileName!: string;

  @Column({ name: 'content_type', type: 'text' })
  contentType!: string;

  @Column({ name: 'byte_size', type: 'bigint' })
  byteSize!: string;

  @Column({ name: 'sha256', type: 'text' })
  sha256!: string;

  @Column({ name: 'tombstoned_at', type: 'timestamptz', nullable: true })
  tombstonedAt!: Date | null;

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

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'uploaded_by_user_pkid' })
  uploadedBy?: Relation<User>;

  @ManyToOne('TaskDocument', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'document_pkid' })
  document?: Relation<TaskDocument>;

  @ManyToOne('TaskDocumentAttachment', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'source_attachment_pkid' })
  sourceAttachment?: Relation<TaskDocumentAttachment> | null;
}
