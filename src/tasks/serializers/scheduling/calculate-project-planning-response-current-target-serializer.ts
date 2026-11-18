// Explicit public allowlist for SchedulePlanningController_calculate.properties.current.properties.target.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class CalculateProjectPlanningResponseCurrentTargetSerializer extends PublicIdentitySerializer {
  @Expose()
  kind!: 'task' | 'checklist';

  @Expose()
  revision!: number;

  @Expose()
  durationDays!: number;

  @Expose()
  earliestStartDate!: null | string;

  @Expose()
  manualStartDate!: null | string;

  @Expose()
  manualFinishDate!: null | string;
}
