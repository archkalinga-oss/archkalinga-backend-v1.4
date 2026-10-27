import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { User } from "../../users/entities/user.entity.js";
import type { Workspace } from "./workspace.entity.js";
import type { WorkspaceRole } from "./workspace-role.entity.js";

/** One mapped row in workspace_invites; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "workspace_invites" })
export class WorkspaceInvite extends NumericEntity {
  @Column({ name: "email", type: "text" })
  email!: string;

  @Column({ name: "token_hash", type: "text" })
  tokenHash!: string;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "status", type: "text", default: () => "'PENDING'" })
  status!: string;

  @Column({ name: "decided_at", type: "timestamptz", nullable: true })
  decidedAt!: Date | null;

  @Column({ name: "revision", type: "integer", default: () => "1" })
  revision!: number;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @ManyToOne("Workspace", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "workspace_pkid" })
  workspace?: Relation<Workspace>;

  @ManyToOne("User", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "invited_by_user_pkid" })
  invitedBy?: Relation<User>;

  @ManyToOne("User", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "intended_user_pkid" })
  intended?: Relation<User> | null;

  @ManyToOne("WorkspaceRole", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "role_pkid" })
  role?: Relation<WorkspaceRole>;
}
