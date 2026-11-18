// Explicit public allowlist for ScheduleItemsController_dependency; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { DependencyScheduleItemResponseReceiptSerializer } from './dependency-schedule-item-response-receipt-serializer.js';
import { CalculateProjectPlanningResponseCurrentSerializer } from './calculate-project-planning-response-current-serializer.js';

@Exclude()
export class DependencyScheduleItemResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  inputRevision!: number;

  @Expose()
  dependencyId!: string;

  @Expose()
  @Type(() => DependencyScheduleItemResponseReceiptSerializer)
  receipt!: DependencyScheduleItemResponseReceiptSerializer;

  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => CalculateProjectPlanningResponseCurrentSerializer)
  current!: CalculateProjectPlanningResponseCurrentSerializer;
}
