// Explicit public allowlist for SchedulingController_gantt.anyOf.0.properties.calendar.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class UncalculatedGanttResponseCalendarSerializer {
  @Expose()
  timezone!: string;

  @Expose()
  workingWeekdays!: Array<number>;

  @Expose()
  hoursPerDay!: number;

  @Expose()
  dateBasis!: 'WORKING_DAYS';

  @Expose()
  datesAreInstants!: boolean;
}
