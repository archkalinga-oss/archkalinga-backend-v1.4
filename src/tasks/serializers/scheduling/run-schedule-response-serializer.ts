// Explicit public allowlist for SchedulingController_run; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import type { JsonValue } from '../../../database/interfaces/json-value.js';

@Exclude()
export class RunScheduleResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  actorUserId!: string;

  @Expose()
  trigger!: string;

  @Expose()
  algorithmVersion!: string;

  @Expose()
  status!: string;

  @Expose()
  inputSnapshot!: JsonValue;

  @Expose()
  summary!: JsonValue;

  @Expose()
  errors!: JsonValue;

  @Expose()
  startedAt!: string;

  @Expose()
  finishedAt!: string;

  @Expose()
  createdAt!: string;
}
