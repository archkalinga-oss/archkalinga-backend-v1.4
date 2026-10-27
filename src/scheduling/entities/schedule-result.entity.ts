import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChecklistEntry } from "../../checklists/entities/checklist-entry.entity.js";
import type { JsonValue } from "../../database/interfaces/json-value.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { Task } from "../../tasks/entities/task.entity.js";
import type { TaskScheduleCalculationRun } from "./task-schedule-calculation-run.entity.js";

/** One mapped row in schedule_results; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "schedule_results" })
export class ScheduleResult extends NumericEntity {
  @Column({ name: "early_start_date", type: "date" })
  earlyStartDate!: string;

  @Column({ name: "early_finish_date", type: "date" })
  earlyFinishDate!: string;

  @Column({ name: "late_start_date", type: "date" })
  lateStartDate!: string;

  @Column({ name: "late_finish_date", type: "date" })
  lateFinishDate!: string;

  @Column({
    name: "early_start_offset",
    type: "numeric",
    precision: 12,
    scale: 4,
  })
  earlyStartOffset!: string;

  @Column({
    name: "early_finish_offset",
    type: "numeric",
    precision: 12,
    scale: 4,
  })
  earlyFinishOffset!: string;

  @Column({
    name: "late_start_offset",
    type: "numeric",
    precision: 12,
    scale: 4,
  })
  lateStartOffset!: string;

  @Column({
    name: "late_finish_offset",
    type: "numeric",
    precision: 12,
    scale: 4,
  })
  lateFinishOffset!: string;

  @Column({ name: "total_float", type: "numeric", precision: 12, scale: 4 })
  totalFloat!: string;

  @Column({ name: "free_float", type: "numeric", precision: 12, scale: 4 })
  freeFloat!: string;

  @Column({ name: "critical", type: "boolean" })
  critical!: boolean;

  @Column({ name: "explanation", type: "jsonb", default: () => "'{}'::jsonb" })
  explanation!: JsonValue;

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

  @ManyToOne("TaskScheduleCalculationRun", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "run_pkid" })
  run?: Relation<TaskScheduleCalculationRun>;

  @ManyToOne("Task", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "task_pkid" })
  task?: Relation<Task> | null;

  @ManyToOne("ChecklistEntry", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: true,
  })
  @JoinColumn({ name: "checklist_entry_pkid" })
  checklistEntry?: Relation<ChecklistEntry> | null;
}
