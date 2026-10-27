// Explicit public allowlist for ChangeRequestsController_impactMap.properties.nodes.items.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class ImpactMapChangeRequestResponseNodesItemVariant2Serializer extends PublicIdentitySerializer {
  @Expose()
  kind!: string;

  @Expose()
  title!: null;
}
