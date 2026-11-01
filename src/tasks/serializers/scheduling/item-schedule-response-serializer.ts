// Explicit public allowlist for SchedulingController_item.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import type { JsonValue } from '../../../database/interfaces/json-value.js';

@Exclude()
export class ItemScheduleResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  checklistItemId!: null | string;

  @Expose()
  explanation!: JsonValue;

  @Expose()
  projectId!: string;

  @Expose()
  runId!: string;

  @Expose()
  taskId!: null | string;

  @Expose()
  earlyStartDate!: string;

  @Expose()
  earlyFinishDate!: string;

  @Expose()
  lateStartDate!: string;

  @Expose()
  lateFinishDate!: string;

  @Expose()
  earlyStartOffset!: string;

  @Expose()
  earlyFinishOffset!: string;

  @Expose()
  lateStartOffset!: string;

  @Expose()
  lateFinishOffset!: string;

  @Expose()
  totalFloat!: string;

  @Expose()
  freeFloat!: string;

  @Expose()
  critical!: boolean;

  @Expose()
  createdAt!: string;
}
