// Explicit public allowlist for ProjectsController_detail.properties.roles.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';

@Exclude()
export class DetailProjectResponseRolesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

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
