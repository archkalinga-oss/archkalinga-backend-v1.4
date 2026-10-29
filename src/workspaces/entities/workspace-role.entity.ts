import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { Workspace } from './workspace.entity.js';

/** One mapped row in workspace_roles; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'workspace_roles' })
export class WorkspaceRole extends NumericEntity {
  @Column({ name: 'name', type: 'text' })
  name!: string;

  @Column({ name: 'permissions', type: 'jsonb', default: () => "'[]'::jsonb" })
  permissions!: string[];

  @Column({ name: 'protected', type: 'boolean', default: () => 'false' })
  protected!: boolean;

  @Column({ name: 'revision', type: 'integer', default: () => '1' })
  revision!: number;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  @ManyToOne('Workspace', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'workspace_pkid' })
  workspace?: Relation<Workspace>;
}
