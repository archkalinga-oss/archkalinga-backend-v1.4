import type { createWorkingCalendar } from '../rules/scheduling/calendar.js';
import type { normalizeScheduleGraph } from '../rules/scheduling/graph.js';
import type { IExpandedScheduleEdge } from './expanded-schedule-edge.interface.js';
import type { IScheduleDependency } from './schedule-dependency.interface.js';

export interface IScheduleCalculationContext {
  calendar: ReturnType<typeof createWorkingCalendar>;
  graph: ReturnType<typeof normalizeScheduleGraph>;
  incoming: Map<string, IExpandedScheduleEdge[]>;
  originals: Map<string, IScheduleDependency>;
}
