import type { IChecklistDependencyValue } from '../../interfaces/checklist-dependency-value.interface.js';
import type { ITaskDependencyValue } from '../../interfaces/task-dependency-value.interface.js';

/** Compare dependency facts, independent of list order or object property order. */
export function sameChecklistDependencies(
  left: readonly IChecklistDependencyValue[],
  right: readonly IChecklistDependencyValue[],
): boolean {
  return sameKeys(left.map(checklistKey), right.map(checklistKey));
}

export function sameTaskDependencies(
  left: readonly ITaskDependencyValue[],
  right: readonly ITaskDependencyValue[],
): boolean {
  return sameKeys(left.map(taskKey), right.map(taskKey));
}

function checklistKey(edge: IChecklistDependencyValue): string {
  return JSON.stringify([
    edge.predecessor,
    edge.successor,
    edge.type,
    edge.lagDays ?? 0,
  ]);
}

function taskKey(edge: ITaskDependencyValue): string {
  return JSON.stringify([edge.predecessorTaskId, edge.type, edge.lagDays ?? 0]);
}

function sameKeys(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  left.sort();
  right.sort();
  return left.every((key, index) => key === right[index]);
}
