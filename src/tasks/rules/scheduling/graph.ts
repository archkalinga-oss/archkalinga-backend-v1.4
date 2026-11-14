import { DomainError } from '../../../common/errors/domain-error.js';
import {
  assertDependencyLag,
  assertScheduleDuration,
} from './schedule-numbers.js';
import type { IScheduleCalculationInput, IScheduleTarget } from './types.js';

import type { IExpandedScheduleEdge } from '../../interfaces/expanded-schedule-edge.interface.js';

export type { IExpandedScheduleEdge } from '../../interfaces/expanded-schedule-edge.interface.js';

export function normalizeScheduleGraph(input: IScheduleCalculationInput) {
  if (input.items.length > 2_000 || input.dependencies.length > 10_000)
    throw new DomainError('SCHEDULE_GRAPH_LIMIT', 422);
  const items = new Map<string, IScheduleTarget>();
  for (const item of input.items) {
    if (items.has(item.id))
      throw new DomainError('DUPLICATE_SCHEDULE_ITEM', 400);
    if (item.projectId !== input.projectId)
      throw new DomainError('CROSS_PROJECT_SCHEDULE_ITEM', 400);
    assertScheduleDuration(item.durationDays);
    if (item.kind !== 'task' && item.kind !== 'checklist')
      throw new DomainError('INVALID_SCHEDULE_KIND', 400);
    items.set(item.id, item);
  }
  const children = new Map<string, string[]>();
  const branchOwners = new Set<string>();
  for (const item of input.items) {
    if (item.kind === 'checklist' && !item.parentTaskId)
      throw new DomainError('CHECKLIST_TASK_REQUIRED', 400);
    if (item.parentTaskId) {
      if (items.get(item.parentTaskId)?.kind !== 'task')
        throw new DomainError('INVALID_SCHEDULE_PARENT', 400);
      const siblings = children.get(item.parentTaskId) ?? [];
      if (!item.branchedToTaskId) siblings.push(item.id);
      children.set(item.parentTaskId, siblings);
    }
    if (item.branchedToTaskId) {
      const child = items.get(item.branchedToTaskId);
      if (
        item.kind !== 'checklist' ||
        !child ||
        child.kind !== 'task' ||
        child.parentTaskId !== item.parentTaskId ||
        branchOwners.has(child.id)
      ) {
        throw new DomainError('INVALID_BRANCH_SCHEDULE_LINK', 400);
      }
      branchOwners.add(child.id);
    }
  }
  for (const item of input.items) {
    const seen = new Set<string>([item.id]);
    let parent = item.parentTaskId;
    while (parent) {
      if (seen.has(parent))
        throw new DomainError('SCHEDULE_HIERARCHY_CYCLE', 400);
      seen.add(parent);
      parent = items.get(parent)?.parentTaskId;
    }
  }
  function resolve(id: string): string {
    const item = items.get(id);
    if (!item) throw new DomainError('INVALID_DEPENDENCY_REFERENCE', 400);
    return item.branchedToTaskId ?? id;
  }
  const leafCache = new Map<string, string[]>();
  function leaves(id: string): string[] {
    const normalized = resolve(id);
    const cached = leafCache.get(normalized);
    if (cached) return cached;
    const descendants = children.get(normalized) ?? [];
    const result = descendants.length
      ? descendants.flatMap(leaves)
      : [normalized];
    leafCache.set(normalized, result);
    return result;
  }
  const edges: IExpandedScheduleEdge[] = [];
  const signatures = new Set<string>();
  const dependencyIds = new Set<string>();
  for (const edge of input.dependencies) {
    const from = resolve(edge.predecessorId);
    const to = resolve(edge.successorId);
    if (from === to) throw new DomainError('SELF_DEPENDENCY', 400);
    assertDependencyLag(edge.lagDays);
    if (!['FS', 'SS', 'FF', 'SF'].includes(edge.type))
      throw new DomainError('INVALID_DEPENDENCY', 400);
    const signature = `${from}:${to}:${edge.type}`;
    if (signatures.has(signature) || dependencyIds.has(edge.id))
      throw new DomainError('DUPLICATE_DEPENDENCY', 400);
    signatures.add(signature);
    dependencyIds.add(edge.id);
    for (const predecessorId of leaves(from))
      for (const successorId of leaves(to)) {
        if (predecessorId === successorId)
          throw new DomainError('ANCESTOR_DEPENDENCY', 400);
        edges.push({ ...edge, predecessorId, successorId });
        if (edges.length > 20_000)
          throw new DomainError('EXPANDED_SCHEDULE_GRAPH_LIMIT', 422);
      }
  }
  const executable = input.items.filter(
    (item) => !item.branchedToTaskId && !children.get(item.id)?.length,
  );
  const order = topologicalOrder(executable, edges);
  return { items, children, leaves, edges, executable, order };
}

function topologicalOrder(
  items: IScheduleTarget[],
  edges: IExpandedScheduleEdge[],
): string[] {
  const degree = new Map(items.map((item) => [item.id, 0]));
  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    degree.set(edge.successorId, (degree.get(edge.successorId) ?? 0) + 1);
    const successors = outgoing.get(edge.predecessorId) ?? [];
    successors.push(edge.successorId);
    outgoing.set(edge.predecessorId, successors);
  }
  const queue = items
    .filter((item) => degree.get(item.id) === 0)
    .map((item) => item.id);
  for (let index = 0; index < queue.length; index++) {
    for (const next of outgoing.get(queue[index] ?? '') ?? []) {
      const remaining = (degree.get(next) ?? 0) - 1;
      degree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  if (queue.length !== items.length)
    throw new DomainError('SCHEDULE_DEPENDENCY_CYCLE', 400);
  return queue;
}
