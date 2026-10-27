import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChecklistSubmission } from "./checklist-submission.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in checklist_review_notes; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "checklist_review_notes" })
export class ChecklistReviewNote extends NumericEntity {
  @Column({ name: "note_id", type: "uuid" })
  noteId!: string;

  @Column({ name: "revision_number", type: "integer" })
  revisionNumber!: number;

  @Column({ name: "body", type: "text" })
  body!: string;

  @Column({ name: "deleted", type: "boolean", default: () => "false" })
  deleted!: boolean;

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
  @JoinColumn({ name: "author_user_pkid" })
  author?: Relation<User>;

  @ManyToOne("ChecklistSubmission", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "submission_pkid" })
  submission?: Relation<ChecklistSubmission>;
}
