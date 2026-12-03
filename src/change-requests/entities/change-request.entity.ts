import type { RequestRouteLevel } from '../interfaces/request-route-level.js';
import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Checklist } from '../../tasks/entities/checklist.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in change_requests; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'change_requests' })
export class ChangeRequest extends NumericEntity {
  @Column({ name: 'work_required', type: 'boolean', default: false })
  workRequired!: boolean;

  @Column({ name: 'route', type: 'jsonb', default: () => "'[]'::jsonb" })
  route!: RequestRouteLevel[];

  @Column({ name: 'current_level', type: 'integer', default: 0 })
  currentLevel!: number;

  @Column({ name: 'closure_reason', type: 'text', nullable: true })
  closureReason!: string | null;

  @Column({ name: 'title', type: 'text' })
  title!: string;

  @Column({ name: 'reason', type: 'text' })
  reason!: string;

  @Column({ name: 'impact_type', type: 'text' })
  impactType!: string;

  @Column({ name: 'priority', type: 'text', default: () => "'NORMAL'" })
  priority!: string;

  @Column({
    name: 'cost_impact',
    type: 'numeric',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  costImpact!: string | null;

  @Column({
    name: 'time_impact_days',
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
  })
  timeImpactDays!: string | null;

  @Column({ name: 'proposed_changes', type: 'text' })
  proposedChanges!: string;

  @Column({ name: 'status', type: 'text', default: () => "'OPEN'" })
  status!: string;

  @Column({ name: 'review_round', type: 'integer', default: () => '1' })
  reviewRound!: number;

  @Column({ name: 'resolution', type: 'text', nullable: true })
  resolution!: string | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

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
  @JoinColumn({ name: 'created_by_user_pkid' })
  createdBy?: Relation<User>;

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'escalated_to_user_pkid' })
  escalatedTo?: Relation<User> | null;

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'resolved_by_user_pkid' })
  resolvedBy?: Relation<User> | null;

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'task_pkid' })
  task?: Relation<Task>;

  @ManyToOne('Checklist', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'checklist_entry_pkid' })
  checklistEntry?: Relation<Checklist> | null;
}
