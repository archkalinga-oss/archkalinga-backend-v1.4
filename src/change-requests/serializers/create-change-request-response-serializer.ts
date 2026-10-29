// Explicit public allowlist for ChangeRequestsController_create; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CreateChangeRequestResponseSerializer {
  @Expose()
  requestId!: string;

  @Expose()
  revision!: number;
}
