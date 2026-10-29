// Explicit public allowlist for PackageController_create.properties.current.properties.checklist.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { CreateTaskPackageResponseCurrentChecklistItemProgressSerializer } from './create-task-package-response-current-checklist-item-progress-serializer.js';
import { CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer } from './create-task-package-response-current-checklist-item-capabilities-item-serializer.js';

@Exclude()
export class CreateTaskPackageResponseCurrentChecklistItemSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentChecklistItemProgressSerializer)
  progress?: CreateTaskPackageResponseCurrentChecklistItemProgressSerializer;

  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
  >;

  @Expose()
  @Type(
    () =>
      CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer,
  )
  capabilities!: Array<CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer>;

  @Expose()
  linkedChildTaskId!: null | string;

  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  title!: string;

  @Expose()
  description!: string;

  @Expose()
  rank!: number;

  @Expose()
  statusId!: null | string;

  @Expose()
  effectiveStage!: null | string;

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
