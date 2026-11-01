// Explicit public allowlist for WorkController_detail; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { TaskResponseChecklistItemSerializer } from './task-response-checklist-item-serializer.js';
import { TaskResponseChildrenItemSerializer } from './task-response-children-item-serializer.js';
import { TaskResponseCapabilitiesSerializer } from './task-response-capabilities-serializer.js';
import { TaskResponseDescriptionSerializer } from './task-response-description-serializer.js';

@Exclude()
export class TaskResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => TaskResponseChecklistItemSerializer)
  checklist!: Array<TaskResponseChecklistItemSerializer>;

  @Expose()
  @Type(() => TaskResponseChildrenItemSerializer)
  children!: Array<TaskResponseChildrenItemSerializer>;

  @Expose()
  @Type(() => TaskResponseCapabilitiesSerializer)
  capabilities!: TaskResponseCapabilitiesSerializer;

  @Expose()
  stage?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

  @Expose()
  percent?: number;

  @Expose()
  reporteeMembershipId!: null | string;

  @Expose()
  assigneeMembershipIds!: Array<string>;

  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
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
  @Type(() => TaskResponseDescriptionSerializer)
  description!: string | TaskResponseDescriptionSerializer;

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
