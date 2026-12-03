// Explicit public allowlist for ChangeRequestsController_read.properties.capabilities; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ReadChangeRequestResponseCapabilitiesSerializer {
  @Expose()
  ESCALATE!: boolean;

  @Expose()
  PROPOSE_RESOLUTION!: boolean;

  @Expose()
  REQUIRE_WORK!: boolean;

  @Expose()
  PASS_DOWN!: boolean;

  @Expose()
  ACCEPT!: boolean;

  @Expose()
  RETURN!: boolean;

  @Expose()
  CLOSE!: boolean;

  @Expose()
  REOPEN!: boolean;

  @Expose()
  TRANSFER!: boolean;
}
