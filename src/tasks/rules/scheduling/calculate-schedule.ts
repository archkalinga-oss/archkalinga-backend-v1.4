import { createWorkingCalendar } from './calendar.js';
import { normalizeScheduleGraph } from './graph.js';
import {
  calculateLateTimings,
  calculateUpperBounds,
} from './schedule-backward-pass.js';
import { edgesBy } from './schedule-calculation-maps.js';
import {
  calculateEarlyTimings,
  calculateLowerBounds,
  calculateNaturalFinish,
} from './schedule-forward-pass.js';
import { buildScheduleOutputs } from './schedule-outputs.js';
import type {
  IScheduleCalculationInput,
  IScheduleCalculationResult,
} from './types.js';

export * from './types.js';

const ALGORITHM_VERSION = 'working-day-cpm/2';

/** Pure bounded CPM calculation. Each pass preserves the reviewed date-boundary conventions. */
export function calculateSchedule(
  input: IScheduleCalculationInput,
): IScheduleCalculationResult {
  const calendar = createWorkingCalendar(input.calendar, input.startDate);
  const graph = normalizeScheduleGraph(input);
  const context = {
    calendar,
    graph,
    incoming: edgesBy(graph.edges, 'successorId'),
    originals: new Map(input.dependencies.map((edge) => [edge.id, edge])),
  };
  const lowerBounds = calculateLowerBounds(input, context);
  const naturalFinish = calculateNaturalFinish(context, lowerBounds);
  const { times, activeEdges } = calculateEarlyTimings(
    input,
    context,
    lowerBounds,
    naturalFinish,
  );
  const upperBounds = calculateUpperBounds(input, context, times);
  const projectFinish = Math.max(
    0,
    ...[...times.values()].map((time) => time.finish),
  );
  calculateLateTimings(
    input,
    context,
    times,
    activeEdges,
    upperBounds,
    projectFinish,
  );
  return {
    algorithmVersion: ALGORITHM_VERSION,
    projectFinish: calendar.dateAt(projectFinish),
    items: buildScheduleOutputs(input, context, times),
  };
}
