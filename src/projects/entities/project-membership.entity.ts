import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from './project.entity.js';
import type { ProjectRole } from './project-role.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in project_memberships; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'project_memberships' })
export class ProjectMembership extends NumericEntity {
  @Column({ name: 'active', type: 'boolean', default: () => 'true' })
  active!: boolean;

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
  @JoinColumn({ name: 'user_pkid' })
  user?: Relation<User>;

  @ManyToOne('ProjectRole', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'role_pkid' })
  role?: Relation<ProjectRole>;
}
