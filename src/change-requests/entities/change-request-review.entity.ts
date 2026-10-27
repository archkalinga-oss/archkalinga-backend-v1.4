import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChangeRequest } from "./change-request.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in change_request_reviews; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "change_request_reviews" })
export class ChangeRequestReview extends NumericEntity {
  @Column({ name: "review_round", type: "integer" })
  reviewRound!: number;

  @Column({ name: "decision", type: "text", nullable: true })
  decision!: string | null;

  @Column({ name: "reason", type: "text", nullable: true })
  reason!: string | null;

  @Column({ name: "decided_at", type: "timestamptz", nullable: true })
  decidedAt!: Date | null;

  @Column({ name: "created_at", type: "timestamptz", default: () => "now()" })
  createdAt!: Date;

  @ManyToOne("Project", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "project_pkid" })
  project?: Relation<Project>;

  @ManyToOne("User", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "reviewer_user_pkid" })
  reviewer?: Relation<User>;

  @ManyToOne("ChangeRequest", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "change_request_pkid" })
  changeRequest?: Relation<ChangeRequest>;
}
