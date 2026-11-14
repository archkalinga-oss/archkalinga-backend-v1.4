import type { EntityManager } from 'typeorm';
import { ScheduleResult } from '../../entities/schedule-result.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { IGanttQueryRow } from '../../interfaces/gantt-query-row.interface.js';

export async function loadGanttRows(
  manager: EntityManager,
  projectId: string,
  runId: string,
  userId: string,
  canReadAll: boolean,
): Promise<IGanttQueryRow[]> {
  const results = await manager.find(ScheduleResult, {
    where: { project: { id: projectId }, run: { id: runId } },
    relations: { task: true, checklistEntry: { task: true } },
    select: {
      task: { pkid: true, id: true, title: true, deletedAt: true },
      checklistEntry: {
        pkid: true,
        id: true,
        title: true,
        deletedAt: true,
        task: { pkid: true, id: true, title: true, deletedAt: true },
      },
    },
  });
  const visibleIds = canReadAll
    ? null
    : await loadGanttVisibleTasks(manager, projectId, userId);
  const rows: IGanttQueryRow[] = [];
  for (const result of results) {
    const entry = result.checklistEntry;
    const task = result.task ?? entry?.task;
    if (
      !task ||
      task.deletedAt ||
      entry?.deletedAt ||
      (visibleIds && !visibleIds.has(task.id))
    )
      continue;
    rows.push({
      task_id: result.task?.id ?? null,
      checklist_entry_id: entry?.id ?? null,
      task_title: task.title,
      checklist_title: entry?.title ?? null,
      early_start_date: result.earlyStartDate,
      early_finish_date: result.earlyFinishDate,
      late_start_date: result.lateStartDate,
      late_finish_date: result.lateFinishDate,
      total_float: result.totalFloat,
      free_float: result.freeFloat,
      critical: result.critical,
    });
  }
  rows.sort(
    (a, b) =>
      compare(a.early_start_date, b.early_start_date) ||
      compare(
        a.task_id ?? a.checklist_entry_id ?? '',
        b.task_id ?? b.checklist_entry_id ?? '',
      ),
  );
  return rows.slice(0, 2001);
}

async function loadGanttVisibleTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const tasks = await manager.find(Task, {
    where: { project: { id: projectId } },
    relations: { parentTask: true, reportee: true },
    select: {
      pkid: true,
      id: true,
      deletedAt: true,
      parentTask: { pkid: true, id: true },
      reportee: { pkid: true, id: true },
    },
  });
  const assignments = await manager.find(TaskAssignee, {
    where: {
      user: { id: userId },
      status: 'ACCEPTED',
      task: { project: { id: projectId } },
    },
    relations: { task: true },
    select: { task: { pkid: true, id: true } },
  });
  const visible = new Set(
    assignments.flatMap((row) => (row.task ? [row.task.id] : [])),
  );
  const byId = new Map(tasks.map((task) => [task.id, task]));
  for (const task of tasks) {
    let current: Task | undefined = task;
    const seen = new Set<string>();
    while (current && !seen.has(current.id) && seen.size < 2000) {
      if (seen.size && current.deletedAt) break;
      seen.add(current.id);
      if (current.reportee?.id === userId) {
        visible.add(task.id);
        break;
      }
      current = byId.get(current.parentTask?.id ?? '');
    }
  }
  return visible;
}

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
