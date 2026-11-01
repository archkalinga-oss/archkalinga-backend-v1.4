// Explicit public allowlist for CollaborationController_view.anyOf.0.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { BoardViewResponseItemsItemTaskSerializer } from './board-view-response-items-item-task-serializer.js';
import { TaskResponseChecklistItemCapabilitiesItemSerializer } from '../tasks/task-response-checklist-item-capabilities-item-serializer.js';

@Exclude()
export class BoardViewResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  cardKind!: string;

  @Expose()
  @Type(() => BoardViewResponseItemsItemTaskSerializer)
  task!: BoardViewResponseItemsItemTaskSerializer;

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
