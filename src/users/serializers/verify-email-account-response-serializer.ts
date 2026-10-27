// Explicit public allowlist for AccountController_verifyEmail; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class VerifyEmailAccountResponseSerializer {
  @Expose()
  verified!: true;
}
