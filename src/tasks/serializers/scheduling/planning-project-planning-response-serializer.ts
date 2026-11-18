// Explicit public allowlist for SchedulePlanningController_planning; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PlanningProjectPlanningResponseReceiptSerializer } from './planning-project-planning-response-receipt-serializer.js';
import { CalculateProjectPlanningResponseCurrentSerializer } from './calculate-project-planning-response-current-serializer.js';

@Exclude()
export class PlanningProjectPlanningResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  projectRevision!: number;

  @Expose()
  @Type(() => PlanningProjectPlanningResponseReceiptSerializer)
  receipt!: PlanningProjectPlanningResponseReceiptSerializer;

  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => CalculateProjectPlanningResponseCurrentSerializer)
  current!: CalculateProjectPlanningResponseCurrentSerializer;
}
