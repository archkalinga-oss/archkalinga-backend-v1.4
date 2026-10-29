// Explicit public allowlist for SessionController_list.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListSessionResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  deviceName!: null | string;

  @Expose()
  createdAt!: string;

  @Expose()
  expiresAt!: string;

  @Expose()
  revokedAt!: null | string;

  @Expose()
  current!: boolean;
}
