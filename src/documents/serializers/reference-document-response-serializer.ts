// Explicit public allowlist for DocumentsController_reference; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ReferenceDocumentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  version!: number;
}
