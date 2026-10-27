// Explicit public allowlist for CollaborationController_view.anyOf.1.properties.items.items.properties.assignees.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";

@Exclude()
export class PublicTaskUserSerializer extends PublicIdentitySerializer {
  @Expose()
  displayName!: string;
}
