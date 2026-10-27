import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { Project } from "./project.entity.js";

/** One mapped row in project_roles; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "project_roles" })
export class ProjectRole extends NumericEntity {
  @Column({ name: "name", type: "text" })
  name!: string;

  @Column({ name: "permissions", type: "jsonb", default: () => "'[]'::jsonb" })
  permissions!: string[];

  @Column({ name: "protected", type: "boolean", default: () => "false" })
  protected!: boolean;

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
