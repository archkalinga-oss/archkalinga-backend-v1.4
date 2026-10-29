// Explicit public allowlist for WorkspacesController_decide; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class DecideWorkspaceResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  status!: string;
}
