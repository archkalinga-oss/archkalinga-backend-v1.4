import type { IExpandedScheduleEdge } from './graph.js';
import type {
  IScheduleCalculationInput,
  IScheduleDependency,
  IScheduleTarget,
} from './types.js';

/** Finish gates need one witness because max(finish) >= bound is disjunctive. */
export function selectFinishWitnesses(
  input: IScheduleCalculationInput,
  leaves: (id: string) => string[],
  naturalFinish: Map<string, number>,
): Map<string, string> {
  const witnesses = new Map<string, string>();
  for (const edge of input.dependencies) {
    const candidates = [...leaves(edge.successorId)].sort(
      (a, b) =>
        (naturalFinish.get(b) ?? 0) - (naturalFinish.get(a) ?? 0) ||
        a.localeCompare(b),
    );
    const first = candidates[0];
    if (first) witnesses.set(edge.id, first);
  }
  return witnesses;
}

export function selectBoundaryEdges(
  expanded: IExpandedScheduleEdge[],
  originals: Map<string, IScheduleDependency>,
  leaves: (id: string) => string[],
  times: Map<string, { early: number }>,
  finishWitnesses: Map<string, string>,
): IExpandedScheduleEdge[] {
  return expanded.filter((edge) => {
    const original = originals.get(edge.id);
    if (!original) return false;
    if (
      (edge.type === 'FF' || edge.type === 'SF') &&
      finishWitnesses.get(edge.id) !== edge.successorId
    )
      return false;
    if (edge.type !== 'SS' && edge.type !== 'SF') return true;
    const candidates = [...leaves(original.predecessorId)].sort(
      (a, b) =>
        (times.get(a)?.early ?? 0) - (times.get(b)?.early ?? 0) ||
        a.localeCompare(b),
    );
    return edge.predecessorId === candidates[0];
  });
}

export function edgeWeight(
  edge: IExpandedScheduleEdge,
  items: Map<string, IScheduleTarget>,
): number {
  const from = items.get(edge.predecessorId)?.durationDays ?? 0;
  const to = items.get(edge.successorId)?.durationDays ?? 0;
  if (edge.type === 'FS') return from + edge.lagDays;
  if (edge.type === 'SS') return edge.lagDays;
  if (edge.type === 'FF') return from - to + edge.lagDays;
  return -to + edge.lagDays;
}
