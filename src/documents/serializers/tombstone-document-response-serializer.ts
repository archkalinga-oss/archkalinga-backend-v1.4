// Explicit public allowlist for DocumentsController_tombstone; regenerate only with reviewed contract changes.
import { Exclude } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class TombstoneDocumentResponseSerializer extends PublicIdentitySerializer {}
