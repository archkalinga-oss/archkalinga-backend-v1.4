import type { IExpandedScheduleEdge } from '../../interfaces/expanded-schedule-edge.interface.js';
import type { IScheduleCalculationContext } from '../../interfaces/schedule-calculation-context.interface.js';
import type { IScheduleCalculationInput } from '../../interfaces/schedule-calculation-input.interface.js';
import type { IScheduleTiming } from '../../interfaces/schedule-timing.interface.js';
import { get } from './schedule-calculation-maps.js';
import {
  selectBoundaryEdges,
  selectFinishWitnesses,
  edgeWeight as weight,
} from './summary-boundaries.js';

export function calculateLowerBounds(
  input: IScheduleCalculationInput,
  context: IScheduleCalculationContext,
) {
  const { graph, calendar } = context;
  const lowerBounds = new Map<string, number>();
  for (const item of input.items) {
    if (item.branchedToTaskId) continue;
    const bounds = [0];
    if (item.earliestStart) bounds.push(calendar.indexOf(item.earliestStart));
    if (item.manualStart) bounds.push(calendar.indexOf(item.manualStart));
    if (
      item.manualFinish &&
      graph.leaves(item.id).length === 1 &&
      graph.leaves(item.id)[0] === item.id
    ) {
      bounds.push(calendar.indexOf(item.manualFinish) - item.durationDays);
    }
    for (const leaf of graph.leaves(item.id))
      lowerBounds.set(leaf, Math.max(lowerBounds.get(leaf) ?? 0, ...bounds));
  }
  return lowerBounds;
}

export function calculateNaturalFinish(
  context: IScheduleCalculationContext,
  lowerBounds: Map<string, number>,
) {
  const { graph, incoming, originals } = context;
  const naturalFinish = new Map<string, number>();
  const naturalStart = new Map<string, number>();
  for (const id of graph.order) {
    const localEdges = (incoming.get(id) ?? []).filter((edge) => {
      const original = originals.get(edge.id);
      return (
        original &&
        graph.leaves(original.predecessorId).length === 1 &&
        graph.leaves(original.successorId).length === 1
      );
    });
    const start = Math.max(
      lowerBounds.get(id) ?? 0,
      ...localEdges.map(
        (edge) =>
          (naturalStart.get(edge.predecessorId) ?? 0) +
          weight(edge, graph.items),
      ),
    );
    naturalStart.set(id, start);
    naturalFinish.set(id, start + get(graph.items, id).durationDays);
  }
  return naturalFinish;
}

export function calculateEarlyTimings(
  input: IScheduleCalculationInput,
  context: IScheduleCalculationContext,
  lowerBounds: Map<string, number>,
  naturalFinish: Map<string, number>,
) {
  const { graph, incoming, originals } = context;
  const finishWitnesses = selectFinishWitnesses(
    input,
    graph.leaves,
    naturalFinish,
  );
  const activeEdges: IExpandedScheduleEdge[] = [];
  const times = new Map<string, IScheduleTiming>();
  for (const id of graph.order) {
    const item = get(graph.items, id);
    const predecessors = selectBoundaryEdges(
      incoming.get(id) ?? [],
      originals,
      graph.leaves,
      times,
      finishWitnesses,
    );
    activeEdges.push(...predecessors);
    const early = Math.max(
      lowerBounds.get(id) ?? 0,
      ...predecessors.map(
        (edge) =>
          get(times, edge.predecessorId).early + weight(edge, graph.items),
      ),
    );
    times.set(id, {
      early,
      finish: early + item.durationDays,
      late: 0,
      lateFinish: 0,
      free: 0,
      driving: [
        ...new Set(
          predecessors
            .filter(
              (edge) =>
                get(times, edge.predecessorId).early +
                  weight(edge, graph.items) ===
                early,
            )
            .map((edge) => edge.id),
        ),
      ],
    });
  }
  return { times, activeEdges };
}
