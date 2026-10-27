// Explicit public allowlist for WorkController_create.properties.capabilities; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class TaskResponseCapabilitiesSerializer {
  @Expose()
  canManage!: boolean;

  @Expose()
  canExecute!: boolean;

  @Expose()
  canReview!: boolean;
}
