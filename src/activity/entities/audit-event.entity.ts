import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { JsonValue } from "../../database/interfaces/json-value.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { Task } from "../../tasks/entities/task.entity.js";
import type { User } from "../../users/entities/user.entity.js";
import type { Workspace } from "../../workspaces/entities/workspace.entity.js";

/** One mapped row in audit_events; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "audit_events" })
export class AuditEvent extends NumericEntity {
  @Column({
    name: "actor_snapshot",
    type: "jsonb",
    default: () => "'{}'::jsonb",
  })
  actorSnapshot!: JsonValue;

  @Column({ name: "event_type", type: "text" })
  eventType!: string;

  @Column({ name: "resource_type", type: "text" })
  resourceType!: string;

  @Column({ name: "resource_id", type: "uuid", nullable: true })
  resourceId!: string | null;

  @Column({ name: "visibility", type: "text" })
  visibility!: string;

  @Column({ name: "before", type: "jsonb", nullable: true })
  before!: JsonValue | null;

  @Column({ name: "after", type: "jsonb", nullable: true })
  after!: JsonValue | null;

  @Column({ name: "metadata", type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: JsonValue;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @ManyToOne("Workspace", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "workspace_pkid" })
  workspace?: Relation<Workspace> | null;

  @ManyToOne("User", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "actor_user_pkid" })
  actor?: Relation<User> | null;

  @ManyToOne("Project", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "project_pkid" })
  project?: Relation<Project> | null;

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "task_pkid" })
  task?: Relation<Task> | null;
}
