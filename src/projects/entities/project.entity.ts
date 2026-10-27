import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { TaskScheduleCalculationRun } from "../../scheduling/entities/task-schedule-calculation-run.entity.js";
import type { User } from "../../users/entities/user.entity.js";
import type { Workspace } from "../../workspaces/entities/workspace.entity.js";

/** One mapped row in projects; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "projects" })
export class Project extends NumericEntity {
  @Column({ name: "name", type: "text" })
  name!: string;

  @Column({ name: "description", type: "text", default: () => "''" })
  description!: string;

  @Column({ name: "archived_at", type: "timestamptz", nullable: true })
  archivedAt!: Date | null;

  @Column({ name: "planned_start_date", type: "date", nullable: true })
  plannedStartDate!: string | null;

  @Column({ name: "required_finish_date", type: "date", nullable: true })
  requiredFinishDate!: string | null;

  @Column({
    name: "schedule_input_revision",
    type: "integer",
    default: () => "0",
  })
  scheduleInputRevision!: number;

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
  @JoinColumn({ name: "created_by_user_pkid" })
  createdBy?: Relation<User>;

  @ManyToOne("TaskScheduleCalculationRun", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "current_schedule_run_pkid" })
  currentScheduleRun?: Relation<TaskScheduleCalculationRun> | null;
}
