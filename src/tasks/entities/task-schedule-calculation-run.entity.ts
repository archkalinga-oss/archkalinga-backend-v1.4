import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { NumericEntity } from '../../common/entities/base.entity.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in task_schedule_calculation_runs; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'task_schedule_calculation_runs' })
export class TaskScheduleCalculationRun extends NumericEntity {
  @Column({ name: 'input_revision', type: 'integer' })
  inputRevision!: number;

  @Column({ name: 'trigger', type: 'text' })
  trigger!: string;

  @Column({ name: 'algorithm_version', type: 'text' })
  algorithmVersion!: string;

  @Column({ name: 'status', type: 'text' })
  status!: string;

  @Column({ name: 'input_snapshot', type: 'jsonb' })
  inputSnapshot!: JsonValue;

  @Column({ name: 'summary', type: 'jsonb', default: () => "'{}'::jsonb" })
  summary!: JsonValue;

  @Column({ name: 'errors', type: 'jsonb', default: () => "'[]'::jsonb" })
  errors!: JsonValue;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz' })
  finishedAt!: Date;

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
}
