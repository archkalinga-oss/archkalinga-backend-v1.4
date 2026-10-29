import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in workspaces; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'workspaces' })
export class Workspace extends NumericEntity {
  @Column({ name: 'name', type: 'text' })
  name!: string;

  @Column({
    name: 'discovery_enabled',
    type: 'boolean',
    default: () => 'false',
  })
  discoveryEnabled!: boolean;

  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt!: Date | null;

  @Column({ name: 'revision', type: 'integer', default: () => '1' })
  revision!: number;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt!: Date;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'created_by_user_pkid' })
  createdBy?: Relation<User>;
}
