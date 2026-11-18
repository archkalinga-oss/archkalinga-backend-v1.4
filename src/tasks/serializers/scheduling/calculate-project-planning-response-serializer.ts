// Explicit public allowlist for SchedulePlanningController_calculate; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CalculateProjectPlanningResponseReceiptSerializer } from './calculate-project-planning-response-receipt-serializer.js';
import { CalculateProjectPlanningResponseCurrentSerializer } from './calculate-project-planning-response-current-serializer.js';

@Exclude()
export class CalculateProjectPlanningResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  @Type(() => CalculateProjectPlanningResponseReceiptSerializer)
  receipt!: CalculateProjectPlanningResponseReceiptSerializer;

  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => CalculateProjectPlanningResponseCurrentSerializer)
  current!: CalculateProjectPlanningResponseCurrentSerializer;
}
