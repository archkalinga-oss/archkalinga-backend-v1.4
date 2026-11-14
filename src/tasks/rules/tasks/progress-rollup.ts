import { DomainError } from '../../../common/errors/domain-error.js';
import type { ChecklistStage } from '../checklists/checklist-transitions.js';

import type { ITaskProgressInput } from '../../interfaces/task-progress-input.interface.js';

export type { ITaskProgressInput } from '../../interfaces/task-progress-input.interface.js';

import type { IChecklistProgressInput } from '../../interfaces/checklist-progress-input.interface.js';

export type { IChecklistProgressInput } from '../../interfaces/checklist-progress-input.interface.js';

import type { ITaskProgress } from '../../interfaces/task-progress.interface.js';

export type { ITaskProgress } from '../../interfaces/task-progress.interface.js';

import type { IProjectProgress } from '../../interfaces/project-progress.interface.js';

export type { IProjectProgress } from '../../interfaces/project-progress.interface.js';

const stageOrder: readonly ChecklistStage[] = [
  'TODO',
  'IN_PROGRESS',
  'IN_REVIEW',
  'DONE',
];

function aggregate(units: readonly ITaskProgress[]): ITaskProgress {
  if (units.length === 0) return { stage: 'TODO', percent: 0 };
  const lowest = units.reduce(
    (minimum, unit) => Math.min(minimum, stageOrder.indexOf(unit.stage)),
    3,
  );
  return {
    stage: stageOrder[lowest] ?? 'TODO',
    percent: units.reduce((sum, unit) => sum + unit.percent, 0) / units.length,
  };
}

/** Call with the entire project tree, before filtering visible records. No rounding occurs. */
export function computeProjectProgress(
  tasks: readonly ITaskProgressInput[],
  entries: readonly IChecklistProgressInput[],
): IProjectProgress {
  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  if (taskMap.size !== tasks.length) throw new DomainError('DUPLICATE_TASK');
  const children = new Map<string, string[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    if (!taskMap.has(task.parentId)) throw new DomainError('PARENT_NOT_FOUND');
    const siblings = children.get(task.parentId) ?? [];
    siblings.push(task.id);
    children.set(task.parentId, siblings);
  }
  const ownUnits = checklistUnits(taskMap, entries);
  const results = new Map<string, ITaskProgress>();
  const remaining = new Map(
    tasks.map((task) => [task.id, children.get(task.id)?.length ?? 0]),
  );
  const ready = tasks
    .filter((task) => remaining.get(task.id) === 0)
    .map((task) => task.id);
  // Iterative postorder supports deep hierarchies without a JavaScript call-stack limit.
  for (let index = 0; index < ready.length; index++) {
    const id = ready[index];
    if (!id) continue;
    const childResults = (children.get(id) ?? []).map((childId) => {
      const child = results.get(childId);
      if (!child) throw new DomainError('INVALID_HIERARCHY_ORDER');
      return child;
    });
    results.set(id, aggregate([...(ownUnits.get(id) ?? []), ...childResults]));
    const parentId = taskMap.get(id)?.parentId;
    if (parentId) {
      const count = (remaining.get(parentId) ?? 0) - 1;
      remaining.set(parentId, count);
      if (count === 0) ready.push(parentId);
    }
  }
  if (results.size !== tasks.length) throw new DomainError('HIERARCHY_CYCLE');
  const roots = tasks
    .filter((task) => task.parentId === null)
    .map((task) => {
      const result = results.get(task.id);
      if (!result) throw new DomainError('INVALID_HIERARCHY_ORDER');
      return result;
    });
  return { tasks: results, projectPercent: aggregate(roots).percent };
}

function checklistUnits(
  tasks: ReadonlyMap<string, ITaskProgressInput>,
  entries: readonly IChecklistProgressInput[],
): Map<string, ITaskProgress[]> {
  const units = new Map<string, ITaskProgress[]>();
  const branches = new Set<string>();
  const entryIds = new Set<string>();
  for (const entry of entries) {
    if (entryIds.has(entry.id)) throw new DomainError('DUPLICATE_CHECKLIST');
    entryIds.add(entry.id);
    if (!tasks.has(entry.taskId)) throw new DomainError('TASK_NOT_FOUND');
    if (entry.branchedTaskId !== null) {
      const child = tasks.get(entry.branchedTaskId);
      if (!child || child.parentId !== entry.taskId || branches.has(child.id)) {
        throw new DomainError('INVALID_BRANCH_LINK');
      }
      branches.add(child.id);
      continue;
    }
    if (entry.stage === null)
      throw new DomainError('EXECUTABLE_STAGE_REQUIRED');
    const unit = {
      stage: entry.stage,
      percent: entry.stage === 'DONE' ? 100 : 0,
    };
    const siblings = units.get(entry.taskId) ?? [];
    siblings.push(unit);
    units.set(entry.taskId, siblings);
  }
  return units;
}

export function displayPercent(progress: number): number {
  return Math.round(progress);
}
