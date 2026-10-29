// Explicit public allowlist for AccountController_signup; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class SignupAccountResponseSerializer {
  @Expose()
  accepted!: true;
}
