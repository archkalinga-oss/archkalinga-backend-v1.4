// Explicit public allowlist for WorkspacesController_create; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class CreateWorkspaceResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  name!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;

  @Expose()
  discoveryEnabled!: boolean;

  @Expose()
  archivedAt!: null | string;
}
