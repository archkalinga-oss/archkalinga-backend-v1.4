// Explicit public allowlist for SchedulingController_gantt.anyOf.1.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class CalculatedGanttResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  kind!: 'task' | 'checklist';

  @Expose()
  currentTitle!: string;

  @Expose()
  parentTaskId!: null | string;

  @Expose()
  branchedToTaskId!: null | string;

  @Expose()
  earlyStart!: string;

  @Expose()
  earlyFinish!: string;

  @Expose()
  lateStart!: string;

  @Expose()
  lateFinish!: string;

  @Expose()
  totalFloatDays!: number;

  @Expose()
  freeFloatDays!: number;

  @Expose()
  critical!: boolean;
}
