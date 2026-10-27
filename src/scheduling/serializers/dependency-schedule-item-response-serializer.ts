// Explicit public allowlist for ScheduleItemsController_dependency; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class DependencyScheduleItemResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  dependencyId!: string;
}
