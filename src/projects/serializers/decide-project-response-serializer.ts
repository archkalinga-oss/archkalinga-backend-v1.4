// Explicit public allowlist for ProjectsController_decide; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../common/serializers/public-identity.serializer.js";

@Exclude()
export class DecideProjectResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  status!: string;
}
