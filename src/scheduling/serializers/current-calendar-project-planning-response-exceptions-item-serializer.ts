// Explicit public allowlist for SchedulePlanningController_currentCalendar.properties.exceptions.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class CurrentCalendarProjectPlanningResponseExceptionsItemSerializer {
  @Expose()
  date!: string;

  @Expose()
  working!: boolean;

  @Expose()
  reason!: null | string;
}
