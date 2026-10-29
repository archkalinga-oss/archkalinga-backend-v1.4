// Explicit public allowlist for ProfileController_me; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class CurrentUserResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  email!: string;

  @Expose()
  displayName!: string;

  @Expose()
  bio!: null | string;

  @Expose()
  profession!: null | string;

  @Expose()
  specialty!: null | string;

  @Expose()
  discoveryEnabled!: boolean;

  @Expose()
  emailVerifiedAt!: null | string;

  @Expose()
  twoFactorEnabled!: boolean;

  @Expose()
  revision!: number;
}
