import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { User } from '../../users/entities/user.entity.js';
import type { Workspace } from './workspace.entity.js';
import type { WorkspaceRole } from './workspace-role.entity.js';

/** One mapped row in workspace_members; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'workspace_members' })
export class WorkspaceMember extends NumericEntity {
  @Column({ name: 'active', type: 'boolean', default: () => 'true' })
  active!: boolean;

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

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'user_pkid' })
  user?: Relation<User>;

  @ManyToOne('WorkspaceRole', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'role_pkid' })
  role?: Relation<WorkspaceRole>;
}
