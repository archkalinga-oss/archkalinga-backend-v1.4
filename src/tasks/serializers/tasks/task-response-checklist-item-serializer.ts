// Explicit public allowlist for WorkController_detail.properties.checklist.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { TaskResponseChecklistItemProgressSerializer } from './task-response-checklist-item-progress-serializer.js';
import { TaskResponseChecklistItemCapabilitiesItemSerializer } from './task-response-checklist-item-capabilities-item-serializer.js';

@Exclude()
export class TaskResponseChecklistItemSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => TaskResponseChecklistItemProgressSerializer)
  progress?: TaskResponseChecklistItemProgressSerializer;

  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
  >;

  @Expose()
  @Type(() => TaskResponseChecklistItemCapabilitiesItemSerializer)
  capabilities!: Array<TaskResponseChecklistItemCapabilitiesItemSerializer>;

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
