// Explicit public allowlist for WorkspacesController_detail; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";
import { DetailWorkspaceResponseRolesItemSerializer } from "./detail-workspace-response-roles-item-serializer.js";
import { DetailWorkspaceResponseMembershipSerializer } from "./detail-workspace-response-membership-serializer.js";

@Exclude()
export class DetailWorkspaceResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => DetailWorkspaceResponseRolesItemSerializer)
  roles!: Array<DetailWorkspaceResponseRolesItemSerializer>;

  @Expose()
  @Type(() => DetailWorkspaceResponseMembershipSerializer)
  membership!: DetailWorkspaceResponseMembershipSerializer;

  @Expose()
  name!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  discoveryEnabled!: boolean;

  @Expose()
  archivedAt!: null | string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
