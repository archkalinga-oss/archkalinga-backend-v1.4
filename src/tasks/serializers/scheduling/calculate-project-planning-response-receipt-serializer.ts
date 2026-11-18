// Explicit public allowlist for SchedulePlanningController_calculate.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CalculateProjectPlanningResponseReceiptSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;
}
