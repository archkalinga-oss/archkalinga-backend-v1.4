import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from '../../projects/entities/project.entity.js';
import type { ProjectCalendar } from './project-calendar.entity.js';

/** One mapped row in project_calendar_exceptions; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'project_calendar_exceptions' })
export class ProjectCalendarException extends NumericEntity {
  @Column({ name: 'date', type: 'date' })
  date!: string;

  @Column({ name: 'working', type: 'boolean' })
  working!: boolean;

  @Column({
    name: 'hours',
    type: 'numeric',
    precision: 6,
    scale: 2,
    nullable: true,
  })
  hours!: string | null;

  @Column({ name: 'reason', type: 'text', nullable: true })
  reason!: string | null;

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

  @ManyToOne('ProjectCalendar', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'calendar_pkid' })
  calendar?: Relation<ProjectCalendar>;
}
