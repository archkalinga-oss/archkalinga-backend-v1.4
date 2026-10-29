import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { ChecklistEntry } from '../../checklists/entities/checklist-entry.entity.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in saved_request_results; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'saved_request_results' })
export class SavedRequestResult extends NumericEntity {
  @Column({ name: 'operation_name', type: 'text' })
  operationName!: string;

  @Column({ name: 'scope', type: 'text' })
  scope!: string;

  @Column({ name: 'idempotency_key', type: 'text' })
  idempotencyKey!: string;

  @Column({ name: 'request_hash', type: 'text' })
  requestHash!: string;

  @Column({ name: 'result', type: 'jsonb' })
  result!: JsonValue;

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
  @JoinColumn({ name: 'actor_user_pkid' })
  actor?: Relation<User>;

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'task_pkid' })
  task?: Relation<Task> | null;

  @ManyToOne('ChecklistEntry', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'checklist_entry_pkid' })
  checklistEntry?: Relation<ChecklistEntry> | null;
}
