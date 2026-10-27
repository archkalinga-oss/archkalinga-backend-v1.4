// Explicit public allowlist for SessionController_login.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class SessionOtpChallengeSerializer {
  @Expose()
  otpRequired!: true;

  @Expose()
  challengeToken!: string;
}
