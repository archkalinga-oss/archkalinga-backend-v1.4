// Explicit public allowlist for SessionController_bootstrap; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class BootstrapSessionResponseSerializer {
  @Expose()
  csrfToken!: string;
}
