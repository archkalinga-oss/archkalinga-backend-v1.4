import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from '../../projects/entities/project.entity.js';
import type { Task } from './task.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in task_assignees; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'task_assignees' })
export class TaskAssignee extends NumericEntity {
  @Column({ type: 'text', default: 'PENDING' })
  status!: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

  @Column({ type: 'integer', default: 1 })
  revision!: number;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt!: Date | null;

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
  @JoinColumn({ name: 'user_pkid' })
  user?: Relation<User>;

  @ManyToOne('Task', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'task_pkid' })
  task?: Relation<Task>;
}
