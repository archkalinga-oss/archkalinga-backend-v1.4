import type { IExpandedScheduleEdge } from '../../interfaces/expanded-schedule-edge.interface.js';
import type { IScheduleCalculationContext } from '../../interfaces/schedule-calculation-context.interface.js';
import type { IScheduleCalculationInput } from '../../interfaces/schedule-calculation-input.interface.js';
import type { IScheduleTiming } from '../../interfaces/schedule-timing.interface.js';
import { edgesBy, get } from './schedule-calculation-maps.js';
import { edgeWeight as weight } from './summary-boundaries.js';

export function calculateUpperBounds(
  input: IScheduleCalculationInput,
  context: IScheduleCalculationContext,
  times: Map<string, IScheduleTiming>,
) {
  const { graph, calendar } = context;
  const upperBounds = new Map<string, number>();
  for (const item of input.items) {
    if (item.branchedToTaskId) continue;
    for (const leaf of graph.leaves(item.id)) {
      const bounds = [upperBounds.get(leaf) ?? Infinity];
      if (
        item.manualStart &&
        get(times, leaf).early === calendar.indexOf(item.manualStart)
      )
        bounds.push(calendar.indexOf(item.manualStart));
      if (item.manualFinish)
        bounds.push(
          calendar.indexOf(item.manualFinish) -
            get(graph.items, leaf).durationDays,
        );
      upperBounds.set(leaf, Math.min(...bounds));
    }
  }
  return upperBounds;
}

export function calculateLateTimings(
  input: IScheduleCalculationInput,
  context: IScheduleCalculationContext,
  times: Map<string, IScheduleTiming>,
  activeEdges: IExpandedScheduleEdge[],
  upperBounds: Map<string, number>,
  projectFinish: number,
) {
  const { graph, calendar } = context;
  const outgoing = edgesBy(activeEdges, 'predecessorId');
  const backwardFinish = input.requiredFinishDate
    ? calendar.indexOf(input.requiredFinishDate)
    : projectFinish;
  for (const id of [...graph.order].reverse()) {
    const time = get(times, id);
    const duration = get(graph.items, id).durationDays;
    const successors = outgoing.get(id) ?? [];
    time.late = Math.min(
      upperBounds.get(id) ?? Infinity,
      backwardFinish - duration,
      ...successors.map(
        (edge) => get(times, edge.successorId).late - weight(edge, graph.items),
      ),
    );
    time.lateFinish = time.late + duration;
    time.free = Math.max(
      0,
      Math.min(
        time.late - time.early,
        projectFinish - time.finish,
        ...successors.map(
          (edge) =>
            get(times, edge.successorId).early -
            time.early -
            weight(edge, graph.items),
        ),
      ),
    );
  }
}
