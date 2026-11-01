// Explicit public allowlist for SchedulingController_gantt.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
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
}
