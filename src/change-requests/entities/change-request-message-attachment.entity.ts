import { NumericEntity } from "../../common/entities/base.entity.js";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { Relation } from "typeorm";
import type { ChangeRequestThreadMessage } from "./change-request-thread-message.entity.js";
import type { Project } from "../../projects/entities/project.entity.js";
import type { User } from "../../users/entities/user.entity.js";

/** One mapped row in change_request_message_attachments; reviewed SQL migrations own constraints and defaults. */
@Entity({ name: "change_request_message_attachments" })
export class ChangeRequestMessageAttachment extends NumericEntity {
  @Column({ name: "storage_key", type: "text" })
  storageKey!: string;

  @Column({ name: "file_name", type: "text" })
  fileName!: string;

  @Column({ name: "content_type", type: "text" })
  contentType!: string;

  @Column({ name: "byte_size", type: "bigint" })
  byteSize!: string;

  @Column({ name: "sha256", type: "text" })
  sha256!: string;

  @Column({ name: "tombstoned_at", type: "timestamptz", nullable: true })
  tombstonedAt!: Date | null;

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
  @JoinColumn({ name: "uploaded_by_user_pkid" })
  uploadedBy?: Relation<User>;

  @ManyToOne("ChangeRequestThreadMessage", {
    eager: false,
    cascade: false,
    onDelete: "RESTRICT",
    nullable: false,
  })
  @JoinColumn({ name: "message_pkid" })
  message?: Relation<ChangeRequestThreadMessage>;
}
