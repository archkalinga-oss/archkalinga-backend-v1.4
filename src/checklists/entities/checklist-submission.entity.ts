import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChecklistEntry } from "./checklist-entry.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in checklist_submissions; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "checklist_submissions" })
export class ChecklistSubmission extends NumericEntity {
  @Column({ name: "attempt_number", type: "integer" })
  attemptNumber!: number;

  @Column({ name: "note", type: "text", nullable: true })
  note!: string | null;

  @Column({ name: "outcome", type: "text", default: () => "'PENDING'" })
  outcome!: string;

  @Column({ name: "decided_at", type: "timestamptz", nullable: true })
  decidedAt!: Date | null;

  @Column({ name: "decision_reason", type: "text", nullable: true })
  decisionReason!: string | null;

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
  @JoinColumn({ name: "submitted_by_user_pkid" })
  submittedBy?: Relation<User>;

  @ManyToOne("User", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "decided_by_user_pkid" })
  decidedBy?: Relation<User> | null;

  @ManyToOne("ChecklistEntry", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "checklist_entry_pkid" })
  checklistEntry?: Relation<ChecklistEntry>;
}
