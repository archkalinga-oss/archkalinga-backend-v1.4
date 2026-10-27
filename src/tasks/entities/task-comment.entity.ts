import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { Project } from "../../projects/entities/project.entity.js";
import type { Task } from "./task.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in task_comments; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "task_comments" })
export class TaskComment extends NumericEntity {
  @Column({ name: "body", type: "text" })
  body!: string;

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
  @JoinColumn({ name: "author_user_pkid" })
  author?: Relation<User>;

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "task_pkid" })
  task?: Relation<Task>;

  @ManyToOne("TaskComment", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "parent_comment_pkid" })
  parentComment?: Relation<TaskComment> | null;
}
