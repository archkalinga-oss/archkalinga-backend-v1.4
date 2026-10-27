import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { JsonValue } from "../../database/interfaces/json-value.js";
import type { Project } from "../../projects/entities/project.entity.js";

/** One mapped row in event_deliveries; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "event_deliveries" })
export class EventDelivery extends NumericEntity {
  @Column({ name: "event_type", type: "text" })
  eventType!: string;

  @Column({ name: "payload", type: "jsonb" })
  payload!: JsonValue;

  @Column({ name: "status", type: "text", default: () => "'PENDING'" })
  status!: string;

  @Column({ name: "attempts", type: "integer", default: () => "0" })
  attempts!: number;

  @Column({ name: "available_at", type: "timestamptz", default: () => "now()" })
  availableAt!: Date;

  @Column({ name: "locked_until", type: "timestamptz", nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt!: Date | null;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @Column({ name: "delivered_at", type: "timestamptz", nullable: true })
  deliveredAt!: Date | null;

  @ManyToOne("Project", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "project_pkid" })
  project?: Relation<Project> | null;
}
