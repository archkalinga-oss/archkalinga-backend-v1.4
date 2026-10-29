// Explicit public allowlist for NotificationsController_summary; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class SummaryNotificationResponseSerializer {
  @Expose()
  unreadCount!: number;
}
