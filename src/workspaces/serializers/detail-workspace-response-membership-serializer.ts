// Explicit public allowlist for WorkspacesController_detail.properties.membership; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class DetailWorkspaceResponseMembershipSerializer extends PublicIdentitySerializer {
  @Expose()
  workspaceId!: string;

  @Expose()
  userId!: string;

  @Expose()
  roleId!: string;

  @Expose()
  active!: boolean;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
