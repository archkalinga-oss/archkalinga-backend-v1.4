import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { ChangeRequest } from './change-request.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { User } from '../../users/entities/user.entity.js';

/** One mapped row in change_request_thread_messages; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'change_request_thread_messages' })
export class ChangeRequestThreadMessage extends NumericEntity {
  @Column({ name: 'body', type: 'text', nullable: true })
  body!: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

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
  @JoinColumn({ name: 'author_user_pkid' })
  author?: Relation<User>;

  @ManyToOne('ChangeRequest', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'change_request_pkid' })
  changeRequest?: Relation<ChangeRequest>;
}
