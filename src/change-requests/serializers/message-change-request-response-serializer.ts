// Explicit public allowlist for ChangeRequestsController_message; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class MessageChangeRequestResponseSerializer {
  @Expose()
  messageId!: string;

  @Expose()
  attachmentId!: null | string;
}
