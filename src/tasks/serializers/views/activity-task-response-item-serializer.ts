// Explicit public allowlist for CollaborationController_activity.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ActivityTaskResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  eventType!: string;

  @Expose()
  actorUserId!: null | string;

  @Expose()
  createdAt!: string;

  @Expose()
  taskId!: null | string;

  @Expose()
  reason!: null | string;

  @Expose()
  resourceId!: null | string;
}
