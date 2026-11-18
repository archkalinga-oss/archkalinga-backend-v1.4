// Explicit public allowlist for NotificationsController_list.properties.items.items.properties.destination.anyOf.4; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListNotificationResponseItemsItemDestinationVariant5Serializer extends PublicIdentitySerializer {
  @Expose()
  kind!: 'CHECKLIST';

  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  submissionId!: null | string;
}
