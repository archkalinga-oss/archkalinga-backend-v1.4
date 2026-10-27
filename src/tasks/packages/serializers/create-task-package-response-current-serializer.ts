// Explicit public allowlist for PackageController_create.properties.current; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";
import { CreateTaskPackageResponseCurrentChecklistItemSerializer } from "./create-task-package-response-current-checklist-item-serializer.js";
import { CreateTaskPackageResponseCurrentChildrenItemSerializer } from "./create-task-package-response-current-children-item-serializer.js";
import { CreateTaskPackageResponseCurrentCapabilitiesSerializer } from "./create-task-package-response-current-capabilities-serializer.js";
import { CreateTaskPackageResponseCurrentDescriptionSerializer } from "./create-task-package-response-current-description-serializer.js";

@Exclude()
export class CreateTaskPackageResponseCurrentSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentChecklistItemSerializer)
  checklist!: Array<CreateTaskPackageResponseCurrentChecklistItemSerializer>;

  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentChildrenItemSerializer)
  children!: Array<CreateTaskPackageResponseCurrentChildrenItemSerializer>;

  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentCapabilitiesSerializer)
  capabilities!: CreateTaskPackageResponseCurrentCapabilitiesSerializer;

  @Expose()
  stage?: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

  @Expose()
  percent?: number;

  @Expose()
  reporteeMembershipId!: null | string;

  @Expose()
  assigneeMembershipIds!: Array<string>;

  @Expose()
  advisories!: Array<
    | "UNFINISHED_PREDECESSOR"
    | "BEFORE_PLANNED_START"
    | "PLANNED_FINISH_PASSED"
    | "DEADLINE_RISK"
  >;

  @Expose()
  labelIds!: Array<string>;

  @Expose()
  parentTaskId!: null | string;

  @Expose()
  projectId!: string;

  @Expose()
  reporteeUserId!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  title!: string;

  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentDescriptionSerializer)
  description!: string | CreateTaskPackageResponseCurrentDescriptionSerializer;

  @Expose()
  rank!: number;

  @Expose()
  taskTypeId!: null | string;

  @Expose()
  priorityId!: null | string;

  @Expose()
  severityId!: null | string;

  @Expose()
  deletedAt!: null | string;

  @Expose()
  durationDays!: null | string;

  @Expose()
  earliestStartDate!: null | string;

  @Expose()
  manualStartDate!: null | string;

  @Expose()
  manualFinishDate!: null | string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
