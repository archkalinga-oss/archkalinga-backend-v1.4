// Explicit public allowlist for ChangeRequestsController_impactMap.properties.impact; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ImpactMapChangeRequestResponseImpactSerializer {
  @Expose()
  type!: string;

  @Expose()
  priority!: string;

  @Expose()
  cost!: null | string;

  @Expose()
  timeDays!: null | string;

  @Expose()
  proposedChanges!: string;
}
