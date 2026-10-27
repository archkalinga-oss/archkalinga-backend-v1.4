// Explicit public allowlist for PackageController_create.properties.current.properties.capabilities; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class CreateTaskPackageResponseCurrentCapabilitiesSerializer {
  @Expose()
  canManage!: boolean;

  @Expose()
  canExecute!: boolean;

  @Expose()
  canReview!: boolean;
}
