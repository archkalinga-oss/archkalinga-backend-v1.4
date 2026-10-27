// Explicit public allowlist for DocumentsController_upload; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class UploadDocumentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  version!: number;

  @Expose()
  fileName!: string;
}
