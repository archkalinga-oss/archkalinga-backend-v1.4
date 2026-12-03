import type { ChangeRequest } from '../../change-requests/entities/change-request.entity.js';
import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { NumericEntity } from '../../common/entities/base.entity.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';
import type { ProjectPriority } from '../../projects/entities/project-priority.entity.js';
import type { ProjectSeverity } from '../../projects/entities/project-severity.entity.js';
import type { ProjectTaskType } from '../../projects/entities/project-task-type.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in tasks; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'tasks' })
export class Task extends NumericEntity {
  @ManyToOne('ChangeRequest', { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'related_change_request_pkid' })
  relatedChangeRequest?: Relation<ChangeRequest> | null;

  @Column({ name: 'required_for_resolution', type: 'boolean', default: false })
  requiredForResolution!: boolean;

  @Column({ name: 'title', type: 'text' })
  title!: string;

  @Column({
    name: 'description',
    type: 'jsonb',
    default: () => '\'""\'::jsonb',
  })
  description!: JsonValue;

  @Column({ name: 'rank', type: 'integer', default: () => '0' })
  rank!: number;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @Column({
    name: 'duration_days',
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
  })
  durationDays!: string | null;

  @Column({ name: 'earliest_start_date', type: 'date', nullable: true })
  earliestStartDate!: string | null;

  @Column({ name: 'manual_start_date', type: 'date', nullable: true })
  manualStartDate!: string | null;

  @Column({ name: 'manual_finish_date', type: 'date', nullable: true })
  manualFinishDate!: string | null;

  @Column({ name: 'revision', type: 'integer', default: () => '1' })
  revision!: number;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;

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
  @JoinColumn({ name: 'reportee_user_pkid' })
  reportee?: Relation<User>;

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'created_by_user_pkid' })
  createdBy?: Relation<User>;

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'parent_task_pkid' })
  parentTask?: Relation<Task> | null;

  @ManyToOne('ProjectTaskType', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'task_type_pkid' })
  taskType?: Relation<ProjectTaskType> | null;

  @ManyToOne('ProjectPriority', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'priority_pkid' })
  priority?: Relation<ProjectPriority> | null;

  @ManyToOne('ProjectSeverity', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'severity_pkid' })
  severity?: Relation<ProjectSeverity> | null;
}
