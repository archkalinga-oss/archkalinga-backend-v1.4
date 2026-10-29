// Explicit public allowlist for SessionController_reauthenticate; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ReauthenticateSessionResponseSerializer {
  @Expose()
  reauthenticated!: boolean;
}
