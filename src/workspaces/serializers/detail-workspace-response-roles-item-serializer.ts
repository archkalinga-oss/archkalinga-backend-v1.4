// Explicit public allowlist for WorkspacesController_detail.properties.roles.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";
import type { JsonValue } from "../../database/interfaces/json-value.js";

@Exclude()
export class DetailWorkspaceResponseRolesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  workspaceId!: string;

  @Expose()
  name!: string;

  @Expose()
  permissions!: JsonValue;

  @Expose()
  protected!: boolean;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
