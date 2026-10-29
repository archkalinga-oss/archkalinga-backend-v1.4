import { DomainError } from '../../common/errors/domain-error.js';
import { createWorkingCalendar } from './calendar.js';
import { normalizeScheduleGraph } from './graph.js';
import type { ScheduleEdge } from './graph.js';
import {
  selectBoundaryEdges,
  selectFinishWitnesses,
  edgeWeight as weight,
} from './summary-boundaries.js';
import type {
  ScheduleInput,
  ScheduleTarget,
  ScheduleOutput,
  ScheduleResult,
} from './types.js';

export * from './types.js';

const ALGORITHM_VERSION = 'working-day-cpm/1';

import type { Timing } from '../interfaces/timing.js';

function get<T>(map: Map<string, T>, id: string): T {
  const value = map.get(id);
  if (value === undefined)
    throw new DomainError('INVALID_SCHEDULE_REFERENCE', 400, { id });
  return value;
}

function edgesBy(
  edges: ScheduleEdge[],
  field: 'predecessorId' | 'successorId',
): Map<string, ScheduleEdge[]> {
  const result = new Map<string, ScheduleEdge[]>();
  for (const edge of edges) {
    const current = result.get(edge[field]) ?? [];
    current.push(edge);
    result.set(edge[field], current);
  }
  return result;
}

/** Pure bounded CPM calculation. See docs/scheduling-conventions.md for date boundaries. */
export function calculateSchedule(input: ScheduleInput): ScheduleResult {
  const calendar = createWorkingCalendar(input.calendar, input.startDate);
  const graph = normalizeScheduleGraph(input);
  const incoming = edgesBy(graph.edges, 'successorId');
  const originals = new Map(input.dependencies.map((edge) => [edge.id, edge]));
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
  const finishWitnesses = selectFinishWitnesses(
    input,
    graph.leaves,
    naturalFinish,
  );
  const activeEdges: ScheduleEdge[] = [];
  const times = new Map<string, Timing>();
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
  const outgoing = edgesBy(activeEdges, 'predecessorId');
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
  const projectFinish = Math.max(
    0,
    ...[...times.values()].map((time) => time.finish),
  );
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
  const outputs = input.items.map((item) => {
    const descendants = graph.leaves(item.id).map((id) => get(times, id));
    const timing: Timing = {
      early: Math.min(...descendants.map((time) => time.early)),
      finish: Math.max(...descendants.map((time) => time.finish)),
      late: Math.min(...descendants.map((time) => time.late)),
      lateFinish: Math.max(...descendants.map((time) => time.lateFinish)),
      free: Math.min(...descendants.map((time) => time.free)),
      driving: [...new Set(descendants.flatMap((time) => time.driving))],
    };
    validateOverrides(item, timing, calendar.indexOf);
    return toOutput(item, timing, calendar.dateAt);
  });
  return {
    algorithmVersion: ALGORITHM_VERSION,
    projectFinish: calendar.dateAt(projectFinish),
    items: outputs,
  };
}

function validateOverrides(
  item: ScheduleTarget,
  time: Timing,
  indexOf: (date: string) => number,
): void {
  if (item.branchedToTaskId) return;
  if (item.manualStart && indexOf(item.manualStart) !== time.early) {
    throw new DomainError('MANUAL_START_CONFLICT', 409, { id: item.id });
  }
  if (item.manualFinish && indexOf(item.manualFinish) !== time.finish) {
    throw new DomainError('MANUAL_FINISH_CONFLICT', 409, { id: item.id });
  }
}

function toOutput(
  item: ScheduleTarget,
  time: Timing,
  dateAt: (index: number) => string,
): ScheduleOutput {
  const totalFloatDays = time.late - time.early;
  return {
    id: item.id,
    kind: item.kind,
    earlyStart: dateAt(time.early),
    earlyFinish: dateAt(time.finish),
    lateStart: dateAt(time.late),
    lateFinish: dateAt(time.lateFinish),
    totalFloatDays,
    freeFloatDays: time.free,
    critical: totalFloatDays <= 0,
    drivingDependencyIds: time.driving,
    warnings: item.branchedToTaskId ? ['BRANCHED_SOURCE_PROJECTION'] : [],
  };
}
