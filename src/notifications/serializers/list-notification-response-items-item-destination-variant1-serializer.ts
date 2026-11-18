// Explicit public allowlist for NotificationsController_list.properties.items.items.properties.destination.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ListNotificationResponseItemsItemDestinationVariant1Serializer {
  @Expose()
  kind!: 'INVITATION' | 'PROJECT';

  @Expose()
  id!: null | string;
}
