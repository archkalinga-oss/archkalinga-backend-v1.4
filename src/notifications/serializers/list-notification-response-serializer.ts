// Explicit public allowlist for NotificationsController_list; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListNotificationResponseItemsItemSerializer } from './list-notification-response-items-item-serializer.js';

@Exclude()
export class ListNotificationResponseSerializer {
  @Expose()
  @Type(() => ListNotificationResponseItemsItemSerializer)
  items!: Array<ListNotificationResponseItemsItemSerializer>;

  @Expose()
  nextOffset!: null | number;

  @Expose()
  nextCursor!: null | string;
}
