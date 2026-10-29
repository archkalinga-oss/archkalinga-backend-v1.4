// Explicit public allowlist for ProfileController_users.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class UserDirectoryResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  email!: string;

  @Expose()
  displayName!: string;

  @Expose()
  disabledAt!: null | string;

  @Expose()
  emailVerifiedAt!: null | string;
}
