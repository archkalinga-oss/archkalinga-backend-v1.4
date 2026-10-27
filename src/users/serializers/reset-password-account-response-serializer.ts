// Explicit public allowlist for AccountController_resetPassword; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class ResetPasswordAccountResponseSerializer {
  @Expose()
  changed!: boolean;
}
