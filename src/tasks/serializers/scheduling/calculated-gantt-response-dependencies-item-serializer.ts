// Explicit public allowlist for SchedulingController_gantt.anyOf.1.properties.dependencies.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class CalculatedGanttResponseDependenciesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  predecessorId!: string;

  @Expose()
  successorId!: string;

  @Expose()
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @Expose()
  lagDays!: number;
}
