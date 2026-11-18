// Explicit public allowlist for SchedulingController_gantt.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CalculatedGanttResponseItemsItemSerializer } from './calculated-gantt-response-items-item-serializer.js';
import { CalculatedGanttResponseDependenciesItemSerializer } from './calculated-gantt-response-dependencies-item-serializer.js';
import { UncalculatedGanttResponseCalendarSerializer } from './uncalculated-gantt-response-calendar-serializer.js';

@Exclude()
export class CalculatedGanttResponseSerializer {
  @Expose()
  runId!: string;

  @Expose()
  algorithmVersion!: string;

  @Expose()
  @Type(() => CalculatedGanttResponseItemsItemSerializer)
  items!: Array<CalculatedGanttResponseItemsItemSerializer>;

  @Expose()
  @Type(() => CalculatedGanttResponseDependenciesItemSerializer)
  dependencies!: Array<CalculatedGanttResponseDependenciesItemSerializer>;

  @Expose()
  hasMore!: boolean;

  @Expose()
  nextOffset!: null | number;

  @Expose()
  status!: 'READY';

  @Expose()
  @Type(() => UncalculatedGanttResponseCalendarSerializer)
  calendar!: null | UncalculatedGanttResponseCalendarSerializer;

  @Expose()
  titleSource!: 'CURRENT';
}
