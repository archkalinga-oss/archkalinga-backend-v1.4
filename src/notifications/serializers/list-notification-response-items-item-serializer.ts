// Explicit public allowlist for NotificationsController_list.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { ListNotificationResponseItemsItemInvitationSerializer } from './list-notification-response-items-item-invitation-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant2Serializer } from './list-notification-response-items-item-destination-variant2-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant3Serializer } from './list-notification-response-items-item-destination-variant3-serializer.js';

@Exclude()
export class ListNotificationResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => ListNotificationResponseItemsItemInvitationSerializer)
  invitation?: ListNotificationResponseItemsItemInvitationSerializer;

  @Expose()
  destination!:
    | ListNotificationResponseItemsItemInvitationSerializer
    | ListNotificationResponseItemsItemDestinationVariant2Serializer
    | ListNotificationResponseItemsItemDestinationVariant3Serializer;

  @Expose()
  userId!: string;

  @Expose()
  sourceEventId!: string;

  @Expose()
  kind!: string;

  @Expose()
  projectId!: null | string;

  @Expose()
  taskId!: null | string;

  @Expose()
  title!: string;

  @Expose()
  body!: string;

  @Expose()
  readAt!: null | string;

  @Expose()
  dismissedAt!: null | string;

  @Expose()
  createdAt!: string;
}
