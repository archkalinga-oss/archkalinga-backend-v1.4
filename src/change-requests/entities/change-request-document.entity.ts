import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChangeRequest } from "./change-request.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { TaskDocument } from "../../documents/entities/task-document.entity.js";

/** One mapped row in change_request_documents; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "change_request_documents" })
export class ChangeRequestDocument extends NumericEntity {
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

  @ManyToOne("ChangeRequest", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "change_request_pkid" })
  changeRequest?: Relation<ChangeRequest>;

  @ManyToOne("TaskDocument", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "document_pkid" })
  document?: Relation<TaskDocument>;
}
