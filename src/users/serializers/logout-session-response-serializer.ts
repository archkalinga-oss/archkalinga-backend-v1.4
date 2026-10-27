// Explicit public allowlist for SessionController_logout; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class LogoutSessionResponseSerializer {
  @Expose()
  revoked!: boolean;
}
