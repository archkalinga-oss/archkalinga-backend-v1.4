// Explicit public allowlist for CollaborationController_view.anyOf.1.properties.items.items.properties.parent.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";

@Exclude()
export class TreeViewResponseItemsItemParentSerializer extends PublicIdentitySerializer {
  @Expose()
  title!: string;
}
