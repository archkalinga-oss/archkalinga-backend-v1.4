import type { IRankedGanttRow } from '../../interfaces/ranked-gantt-row.interface.js';
import type { IGanttQueryRow } from '../../interfaces/gantt-query-row.interface.js';

/** Current presentation hierarchy/ranks do not change immutable run calculations. */
export function orderGanttRows(rows: IRankedGanttRow[]): IGanttQueryRow[] {
  const groups = new Map<string, IRankedGanttRow[]>();
  for (const item of rows) {
    const group = groups.get(item.taskId) ?? [];
    group.push(item);
    groups.set(item.taskId, group);
  }
  const tasks = [...groups.values()]
    .map((group) => group[0]!)
    .sort(compareTask);
  const children = new Map<string, IRankedGanttRow[]>();
  for (const task of tasks) {
    const siblings = children.get(task.parentTaskId ?? '') ?? [];
    siblings.push(task);
    children.set(task.parentTaskId ?? '', siblings);
  }
  const roots = tasks.filter(
    (task) => !task.parentTaskId || !groups.has(task.parentTaskId),
  );
  const output: IGanttQueryRow[] = [];
  const visited = new Set<string>();
  for (const root of [...roots, ...tasks]) {
    const pending = [root];
    while (pending.length) {
      const task = pending.pop()!;
      if (visited.has(task.taskId)) continue;
      visited.add(task.taskId);
      output.push(
        ...groups
          .get(task.taskId)!
          .sort(compareChecklist)
          .map((item) => item.row),
      );
      pending.push(...[...(children.get(task.taskId) ?? [])].reverse());
    }
  }
  return output;
}

function compareTask(a: IRankedGanttRow, b: IRankedGanttRow): number {
  return a.taskRank - b.taskRank || a.taskId.localeCompare(b.taskId);
}

function compareChecklist(a: IRankedGanttRow, b: IRankedGanttRow): number {
  if (a.checklistRank === null || b.checklistRank === null)
    return a.checklistRank === b.checklistRank
      ? 0
      : a.checklistRank === null
        ? -1
        : 1;
  return (
    a.checklistRank - b.checklistRank ||
    a.row.checklist_entry_id!.localeCompare(b.row.checklist_entry_id!)
  );
}
