// Explicit public allowlist for ProjectsController_invite; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class InviteProjectResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  email!: string;

  @Expose()
  status!: string;

  @Expose()
  expiresAt!: string;
}
