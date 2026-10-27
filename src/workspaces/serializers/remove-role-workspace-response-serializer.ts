// Explicit public allowlist for WorkspacesController_removeRole; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class RemoveRoleWorkspaceResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  deleted!: boolean;
}
