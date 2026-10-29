import { NumericEntity } from '../../common/entities/base.entity.js';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { User } from './user.entity.js';

/** One mapped row in user_sessions; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: 'user_sessions' })
export class UserSession extends NumericEntity {
  @Column({ name: 'refresh_token_hash', type: 'text' })
  refreshTokenHash!: string;

  @Column({ name: 'previous_refresh_token_hash', type: 'text', nullable: true })
  previousRefreshTokenHash!: string | null;

  @Column({ name: 'token_generation', type: 'integer', default: () => '0' })
  tokenGeneration!: number;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ name: 'rotated_at', type: 'timestamptz', nullable: true })
  rotatedAt!: Date | null;

  @Column({ name: 'reauthenticated_at', type: 'timestamptz', nullable: true })
  reauthenticatedAt!: Date | null;

  @Column({ name: 'device_name', type: 'text', nullable: true })
  deviceName!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  @ManyToOne('User', {
    eager: false,
    cascade: false,
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'user_pkid' })
  user?: Relation<User>;
}
