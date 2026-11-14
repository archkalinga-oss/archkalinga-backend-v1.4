import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { NumericEntity } from '../../common/entities/base.entity.js';
import type { ProjectLabel } from '../../projects/entities/project-label.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { Task } from './task.entity.js';

/** One mapped row in task_labels; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'task_labels' })
export class TaskLabel extends NumericEntity {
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

  @ManyToOne('ProjectLabel', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'label_pkid' })
  label?: Relation<ProjectLabel>;
}
