import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from '../../projects/entities/project.entity.js';
import type { ProjectStatus } from '../../projects/entities/project-status.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';

/** One mapped row in checklist_entries; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'checklist_entries' })
export class ChecklistEntry extends NumericEntity {
  @Column({ name: 'title', type: 'text' })
  title!: string;

  @Column({ name: 'description', type: 'text', default: () => "''" })
  description!: string;

  @Column({ name: 'rank', type: 'integer', default: () => '0' })
  rank!: number;

  @Column({ name: 'effective_stage', type: 'text', nullable: true })
  effectiveStage!: string | null;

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

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'task_pkid' })
  task?: Relation<Task>;

  @ManyToOne('ProjectStatus', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'status_pkid' })
  status?: Relation<ProjectStatus> | null;

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'linked_child_task_pkid' })
  linkedChildTask?: Relation<Task> | null;
}
