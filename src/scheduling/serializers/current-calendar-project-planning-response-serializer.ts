// Explicit public allowlist for SchedulePlanningController_currentCalendar; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { CurrentCalendarProjectPlanningResponseExceptionsItemSerializer } from "./current-calendar-project-planning-response-exceptions-item-serializer.js";

@Exclude()
export class CurrentCalendarProjectPlanningResponseSerializer {
  @Expose()
  calendarId!: null | string;

  @Expose()
  calendarRevision!: number;

  @Expose()
  inputRevision!: number;

  @Expose()
  timezone!: string;

  @Expose()
  workingWeekdays!: Array<number>;

  @Expose()
  hoursPerDay!: number;

  @Expose()
  @Type(() => CurrentCalendarProjectPlanningResponseExceptionsItemSerializer)
  exceptions!: Array<CurrentCalendarProjectPlanningResponseExceptionsItemSerializer>;
}
