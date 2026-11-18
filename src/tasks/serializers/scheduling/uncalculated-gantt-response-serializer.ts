// Explicit public allowlist for SchedulingController_gantt.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { UncalculatedGanttResponseCalendarSerializer } from './uncalculated-gantt-response-calendar-serializer.js';
import type { JsonValue } from '../../../database/interfaces/json-value.js';

@Exclude()
export class UncalculatedGanttResponseSerializer {
  @Expose()
  runId!: null;

  @Expose()
  items!: Array<JsonValue>;

  @Expose()
  dependencies!: Array<JsonValue>;

  @Expose()
  hasMore!: boolean;

  @Expose()
  status!: 'NOT_CALCULATED';

  @Expose()
  @Type(() => UncalculatedGanttResponseCalendarSerializer)
  calendar!: null | UncalculatedGanttResponseCalendarSerializer;

  @Expose()
  titleSource!: 'CURRENT';

  @Expose()
  nextOffset!: null | number;
}
