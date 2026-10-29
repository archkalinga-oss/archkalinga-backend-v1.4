// Explicit public allowlist for NotificationsController_list.properties.items.items.properties.invitation; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ListNotificationResponseItemsItemInvitationSerializer {
  @Expose()
  id!: null | string;

  @Expose()
  kind!: string;
}
