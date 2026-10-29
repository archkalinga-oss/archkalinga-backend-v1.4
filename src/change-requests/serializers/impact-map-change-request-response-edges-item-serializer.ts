// Explicit public allowlist for ChangeRequestsController_impactMap.properties.edges.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ImpactMapChangeRequestResponseEdgesItemSerializer {
  @Expose()
  from!: string;

  @Expose()
  to!: string;

  @Expose()
  relationship!: string;
}
