// Explicit public allowlist for OtpController_configure; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ConfigureTwoFactorResponseSerializer {
  @Expose()
  updated!: boolean;
}
