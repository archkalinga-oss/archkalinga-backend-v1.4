import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity } from "typeorm";

@Entity({ name: "users" })
export class User extends NumericEntity {
  @Column({ name: "email", type: "text" })
  email!: string;

  @Column({ name: "display_name", type: "text" })
  displayName!: string;

  @Column({ name: "password_hash", type: "text" })
  passwordHash!: string;

  @Column({ name: "email_verified_at", type: "timestamptz", nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ name: "disabled_at", type: "timestamptz", nullable: true })
  disabledAt!: Date | null;

  @Column({
    name: "discovery_enabled",
    type: "boolean",
    default: () => "false",
  })
  discoveryEnabled!: boolean;

  @Column({ name: "bio", type: "text", nullable: true })
  bio!: string | null;

  @Column({ name: "profession", type: "text", nullable: true })
  profession!: string | null;

  @Column({ name: "specialty", type: "text", nullable: true })
  specialty!: string | null;

  @Column({ name: "token_generation", type: "integer", default: () => "0" })
  tokenGeneration!: number;

  @Column({ name: "verification_token_hash", type: "text", nullable: true })
  verificationTokenHash!: string | null;

  @Column({
    name: "verification_expires_at",
    type: "timestamptz",
    nullable: true,
  })
  verificationExpiresAt!: Date | null;

  @Column({ name: "reset_token_hash", type: "text", nullable: true })
  resetTokenHash!: string | null;

  @Column({ name: "reset_expires_at", type: "timestamptz", nullable: true })
  resetExpiresAt!: Date | null;

  @Column({ name: "failed_login_count", type: "integer", default: () => "0" })
  failedLoginCount!: number;

  @Column({ name: "locked_until", type: "timestamptz", nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: "revision", type: "integer", default: () => "1" })
  revision!: number;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @Column({
    name: "two_factor_enabled",
    type: "boolean",
    default: () => "false",
  })
  twoFactorEnabled!: boolean;
}
