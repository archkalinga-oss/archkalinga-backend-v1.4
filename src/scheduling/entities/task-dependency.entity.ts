import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { Project } from "../../projects/entities/project.entity.js";
import type { Task } from "../../tasks/entities/task.entity.js";

/** One mapped row in task_dependencies; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "task_dependencies" })
export class TaskDependency extends NumericEntity {
  @Column({ name: "type", type: "text" })
  type!: string;

  @Column({
    name: "lag_days",
    type: "numeric",
    precision: 12,
    scale: 4,
    default: () => "0",
  })
  lagDays!: string;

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

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "predecessor_pkid" })
  predecessor?: Relation<Task>;

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "successor_pkid" })
  successor?: Relation<Task>;
}
