// Explicit public allowlist for DocumentsController_list.items.properties.latestFile.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListDocumentResponseItemLatestFileSerializer extends PublicIdentitySerializer {
  @Expose()
  version!: number;

  @Expose()
  fileName!: string;

  @Expose()
  contentType!: string;

  @Expose()
  byteSize!: number;

  @Expose()
  tombstonedAt!: null | string;

  @Expose()
  createdAt!: string;
}
