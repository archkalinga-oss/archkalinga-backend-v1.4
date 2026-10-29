// Explicit public allowlist for ProfileController_discovery.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class DiscoverWorkspaceMembersResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  displayName!: string;

  @Expose()
  bio!: null | string;

  @Expose()
  profession!: null | string;

  @Expose()
  specialty!: null | string;
}
