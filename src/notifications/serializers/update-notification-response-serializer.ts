// Explicit public allowlist for NotificationsController_update; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class UpdateNotificationResponseSerializer {
  @Expose()
  updated!: boolean;
}
