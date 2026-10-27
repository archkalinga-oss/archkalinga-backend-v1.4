// Explicit public allowlist for ChangeRequestsController_read.properties.capabilities; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class ReadChangeRequestResponseCapabilitiesSerializer {
  @Expose()
  resolve!: boolean;

  @Expose()
  reopen!: boolean;

  @Expose()
  review!: boolean;

  @Expose()
  escalate!: boolean;
}
