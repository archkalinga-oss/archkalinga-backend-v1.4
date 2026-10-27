// Explicit public allowlist for ChangeRequestsController_editMessage; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class EditMessageChangeRequestResponseSerializer {
  @Expose()
  messageId!: string;

  @Expose()
  revision!: number;
}
