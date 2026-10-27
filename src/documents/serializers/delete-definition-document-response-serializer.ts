// Explicit public allowlist for DocumentsController_deleteDefinition; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class DeleteDefinitionDocumentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  revision!: number;

  @Expose()
  unavailable!: boolean;
}
