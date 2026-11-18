import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { ListNotificationResponseSerializer } from './list-notification-response-serializer.js';
import { ListNotificationResponseItemsItemSerializer } from './list-notification-response-items-item-serializer.js';
import { ListNotificationResponseItemsItemInvitationSerializer } from './list-notification-response-items-item-invitation-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant1Serializer } from './list-notification-response-items-item-destination-variant1-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant2Serializer } from './list-notification-response-items-item-destination-variant2-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant3Serializer } from './list-notification-response-items-item-destination-variant3-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant4Serializer } from './list-notification-response-items-item-destination-variant4-serializer.js';
import { ListNotificationResponseItemsItemDestinationVariant5Serializer } from './list-notification-response-items-item-destination-variant5-serializer.js';
import { SummaryNotificationResponseSerializer } from './summary-notification-response-serializer.js';
import { UpdateNotificationResponseSerializer } from './update-notification-response-serializer.js';

export const NotificationsResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  NotificationsController_list: ListNotificationResponseSerializer,
  'NotificationsController_list.properties.items.items':
    ListNotificationResponseItemsItemSerializer,
  'NotificationsController_list.properties.items.items.properties.invitation':
    ListNotificationResponseItemsItemInvitationSerializer,
  'NotificationsController_list.properties.items.items.properties.destination.anyOf.0':
    ListNotificationResponseItemsItemDestinationVariant1Serializer,
  'NotificationsController_list.properties.items.items.properties.destination.anyOf.1':
    ListNotificationResponseItemsItemDestinationVariant2Serializer,
  'NotificationsController_list.properties.items.items.properties.destination.anyOf.2':
    ListNotificationResponseItemsItemDestinationVariant3Serializer,
  'NotificationsController_list.properties.items.items.properties.destination.anyOf.3':
    ListNotificationResponseItemsItemDestinationVariant4Serializer,
  'NotificationsController_list.properties.items.items.properties.destination.anyOf.4':
    ListNotificationResponseItemsItemDestinationVariant5Serializer,
  NotificationsController_summary: SummaryNotificationResponseSerializer,
  NotificationsController_update: UpdateNotificationResponseSerializer,
};
