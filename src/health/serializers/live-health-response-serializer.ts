// Explicit public allowlist for HealthController_live; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class LiveHealthResponseSerializer {
  @Expose()
  status!: string;
}
