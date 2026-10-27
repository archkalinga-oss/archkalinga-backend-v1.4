import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChecklistEntry } from "../../checklists/entities/checklist-entry.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { Task } from "../../tasks/entities/task.entity.js";
import type { TaskDocumentRevision } from "./task-document-revision.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in task_documents; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "task_documents" })
export class TaskDocument extends NumericEntity {
  @Column({ name: "kind", type: "text" })
  kind!: string;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt!: Date | null;

  @Column({ name: "revision", type: "integer", default: () => "1" })
  revision!: number;

  @Column({ name: "updated_at", type: "timestamptz", default: () => "now()" })
  updatedAt!: Date;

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
  @JoinColumn({ name: "created_by_user_pkid" })
  createdBy?: Relation<User>;

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "task_pkid" })
  task?: Relation<Task>;

  @ManyToOne("ChecklistEntry", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "checklist_entry_pkid" })
  checklistEntry?: Relation<ChecklistEntry> | null;

  @ManyToOne("TaskDocument", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "source_document_pkid" })
  sourceDocument?: Relation<TaskDocument> | null;

  @ManyToOne("TaskDocumentRevision", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "current_revision_pkid" })
  currentRevision?: Relation<TaskDocumentRevision> | null;
}
