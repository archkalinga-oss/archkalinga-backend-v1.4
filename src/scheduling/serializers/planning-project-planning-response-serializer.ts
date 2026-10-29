// Explicit public allowlist for SchedulePlanningController_planning; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class PlanningProjectPlanningResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  projectRevision!: number;
}
