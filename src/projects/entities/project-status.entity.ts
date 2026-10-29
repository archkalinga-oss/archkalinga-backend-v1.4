import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Project } from './project.entity.js';

/** One mapped row in project_statuses; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'project_statuses' })
export class ProjectStatus extends NumericEntity {
  @Column({ name: 'name', type: 'text' })
  name!: string;

  @Column({ name: 'stage', type: 'text' })
  stage!: string;

  @Column({ name: 'canonical', type: 'boolean', default: () => 'false' })
  canonical!: boolean;

  @Column({ name: 'active', type: 'boolean', default: () => 'true' })
  active!: boolean;

  @Column({ name: 'color', type: 'text', nullable: true })
  color!: string | null;

  @Column({ name: 'rank', type: 'integer', default: () => '0' })
  rank!: number;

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
}
