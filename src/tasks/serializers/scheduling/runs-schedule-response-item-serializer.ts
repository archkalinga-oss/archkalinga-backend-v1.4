// Explicit public allowlist for SchedulingController_runs.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class RunsScheduleResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  inputRevision!: number;

  @Expose()
  trigger!: string;

  @Expose()
  algorithmVersion!: string;

  @Expose()
  status!: string;

  @Expose()
  finishedAt!: string;
}
