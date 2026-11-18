// Explicit public allowlist for ScheduleItemsController_dependency.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class DependencyScheduleItemResponseReceiptSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  dependencyId!: string;
}
