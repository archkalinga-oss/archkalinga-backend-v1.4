// Explicit public allowlist for SchedulingController_overrides.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import type { JsonValue } from '../../../database/interfaces/json-value.js';

@Exclude()
export class OverridesScheduleResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  workspaceId!: null | string;

  @Expose()
  projectId!: null | string;

  @Expose()
  actorUserId!: null | string;

  @Expose()
  actorSnapshot!: JsonValue;

  @Expose()
  eventType!: string;

  @Expose()
  resourceType!: string;

  @Expose()
  resourceId!: null | string;

  @Expose()
  visibility!: string;

  @Expose()
  taskId!: null | string;

  @Expose()
  before!: JsonValue;

  @Expose()
  after!: JsonValue;

  @Expose()
  metadata!: JsonValue;

  @Expose()
  createdAt!: string;
}
