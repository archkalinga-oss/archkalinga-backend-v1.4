// Explicit public allowlist for DocumentsController_history.properties.versions.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class HistoryDocumentResponseVersionsItemSerializer extends PublicIdentitySerializer {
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
