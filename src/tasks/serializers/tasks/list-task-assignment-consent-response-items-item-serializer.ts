// Explicit public allowlist for TaskAssignmentConsentController_list.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListTaskAssignmentConsentResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  userId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  title!: string;

  @Expose()
  revision!: number;

  @Expose()
  status!: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

  @Expose()
  decidedAt!: string | null;

  @Expose()
  displayName!: string;
}
