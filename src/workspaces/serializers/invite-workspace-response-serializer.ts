// Explicit public allowlist for WorkspacesController_invite; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class InviteWorkspaceResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  email!: string;

  @Expose()
  status!: string;

  @Expose()
  expiresAt!: string;
}
