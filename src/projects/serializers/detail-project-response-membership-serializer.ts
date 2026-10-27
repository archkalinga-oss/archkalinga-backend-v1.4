// Explicit public allowlist for ProjectsController_detail.properties.membership; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class DetailProjectResponseMembershipSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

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
