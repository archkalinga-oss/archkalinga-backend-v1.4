// Explicit public allowlist for NotificationsController_list.properties.items.items.properties.destination.anyOf.3; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListNotificationResponseItemsItemDestinationVariant4Serializer extends PublicIdentitySerializer {
  @Expose()
  kind!: 'ASSIGNMENT_OFFER';

  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;
}
