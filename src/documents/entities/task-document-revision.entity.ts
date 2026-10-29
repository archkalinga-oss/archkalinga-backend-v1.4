import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { JsonValue } from '../../database/interfaces/json-value.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { TaskDocument } from './task-document.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in task_document_revisions; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'task_document_revisions' })
export class TaskDocumentRevision extends NumericEntity {
  @Column({ name: 'revision_number', type: 'integer' })
  revisionNumber!: number;

  @Column({ name: 'name', type: 'text' })
  name!: string;

  @Column({ name: 'description', type: 'text', default: () => "''" })
  description!: string;

  @Column({ name: 'metadata', type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata!: JsonValue;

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
  @JoinColumn({ name: 'author_user_pkid' })
  author?: Relation<User>;

  @ManyToOne('TaskDocument', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'document_pkid' })
  document?: Relation<TaskDocument>;
}
