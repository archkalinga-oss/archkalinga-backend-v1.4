// Explicit public allowlist for SchedulePlanningController_calculate; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CalculateProjectPlanningResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;
}
