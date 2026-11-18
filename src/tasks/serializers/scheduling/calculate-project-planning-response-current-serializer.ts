// Explicit public allowlist for SchedulePlanningController_calculate.properties.current; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CalculateProjectPlanningResponseCurrentTargetSerializer } from './calculate-project-planning-response-current-target-serializer.js';

@Exclude()
export class CalculateProjectPlanningResponseCurrentSerializer {
  @Expose()
  runId!: null | string;

  @Expose()
  inputRevision!: number;

  @Expose()
  projectRevision!: number;

  @Expose()
  @Type(() => CalculateProjectPlanningResponseCurrentTargetSerializer)
  target!: null | CalculateProjectPlanningResponseCurrentTargetSerializer;
}
