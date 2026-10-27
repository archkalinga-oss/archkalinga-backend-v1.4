// Explicit public allowlist for ProjectsController_detail.properties.statuses.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class DetailProjectResponseStatusesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  name!: string;

  @Expose()
  stage!: string;

  @Expose()
  canonical!: boolean;

  @Expose()
  active!: boolean;

  @Expose()
  color!: null | string;

  @Expose()
  rank!: number;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
