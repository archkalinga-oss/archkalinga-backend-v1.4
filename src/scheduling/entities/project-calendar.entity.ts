import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { Project } from "../../projects/entities/project.entity.js";

/** One mapped row in project_calendars; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "project_calendars" })
export class ProjectCalendar extends NumericEntity {
  @Column({ name: "timezone", type: "text", default: () => "'UTC'" })
  timezone!: string;

  @Column({
    name: "work_week",
    type: "integer",
    array: true,
    default: () => "ARRAY[1,2,3,4,5]",
  })
  workWeek!: number[];

  @Column({
    name: "hours_per_day",
    type: "numeric",
    precision: 6,
    scale: 2,
    default: () => "8",
  })
  hoursPerDay!: string;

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
}
