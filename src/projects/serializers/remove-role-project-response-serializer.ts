// Explicit public allowlist for ProjectsController_removeRole; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class RemoveRoleProjectResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  deleted!: boolean;
}
