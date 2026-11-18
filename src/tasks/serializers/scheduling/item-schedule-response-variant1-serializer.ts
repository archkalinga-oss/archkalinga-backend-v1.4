// Explicit public allowlist for SchedulingController_item.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { UncalculatedGanttResponseCalendarSerializer } from './uncalculated-gantt-response-calendar-serializer.js';

@Exclude()
export class ItemScheduleResponseVariant1Serializer {
  @Expose()
  status!: 'NOT_CALCULATED' | 'NOT_IN_RUN';

  @Expose()
  runId!: null | string;

  @Expose()
  @Type(() => UncalculatedGanttResponseCalendarSerializer)
  calendar!: null | UncalculatedGanttResponseCalendarSerializer;
}
