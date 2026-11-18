// Explicit public allowlist for WorkController_workflow.anyOf.0.properties.current; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ChecklistActionResultCurrentSerializer extends PublicIdentitySerializer {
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
  linkedChildTaskId!: null | string;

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
