// Explicit public allowlist for SchedulePlanningController_planning.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class PlanningProjectPlanningResponseReceiptSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  projectRevision!: number;
}
