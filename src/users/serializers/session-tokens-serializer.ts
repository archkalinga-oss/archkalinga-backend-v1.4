// Explicit public allowlist for OtpController_validate; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class SessionTokensSerializer {
  @Expose()
  accessToken!: string;

  @Expose()
  expiresIn!: number;

  @Expose()
  csrfToken!: string;
}
