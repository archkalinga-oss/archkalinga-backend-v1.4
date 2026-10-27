// Explicit public allowlist for ChangeRequestsController_impactMap.properties.nodes.items.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class ImpactMapChangeRequestResponseNodesItemVariant1Serializer extends PublicIdentitySerializer {
  @Expose()
  kind!: string;

  @Expose()
  title!: string;
}
