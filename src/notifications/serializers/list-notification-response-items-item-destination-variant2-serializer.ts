// Explicit public allowlist for NotificationsController_list.properties.items.items.properties.destination.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ListNotificationResponseItemsItemDestinationVariant2Serializer {
  @Expose()
  kind!: 'TASK' | 'CHANGE_REQUEST';

  @Expose()
  projectId!: null | string;

  @Expose()
  id!: null | string;
}
