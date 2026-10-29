import { IsNull, type EntityManager } from 'typeorm';
import { Project } from '../../projects/entities/project.entity.js';
import { ProjectCalendar } from '../../scheduling/entities/project-calendar.entity.js';
import { TaskDependency } from '../../scheduling/entities/task-dependency.entity.js';
import { ChecklistDependency } from '../../scheduling/entities/checklist-dependency.entity.js';
import { ChecklistEntry } from '../../checklists/entities/checklist-entry.entity.js';
import { queryRows } from '../../database/query.js';
import type { loadProjectProgress } from '../../tasks/queries/calculate-project-progress.js';

export async function executionAdvisories(
  manager: EntityManager,
  projectId: string,
  progress: Awaited<ReturnType<typeof loadProjectProgress>>,
  now = new Date(),
) {
  const project = await manager.findOne(Project, {
    relations: { currentScheduleRun: true },
    select: { currentScheduleRun: { id: true, pkid: true } },
    where: { id: projectId },
  });
  const calendar = await manager.findOneBy(ProjectCalendar, {
    project: { id: projectId },
  });
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: calendar?.timezone ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const outputs =
    (project?.currentScheduleRun?.id ?? null)
      ? await queryRows<{
          taskId: string | null;
          checklistEntryId: string | null;
          earlyStartDate: string;
          earlyFinishDate: string;
          lateFinishDate: string;
          totalFloat: string;
        }>(
          manager,
          `select task_id as "taskId",checklist_entry_id as "checklistEntryId",early_start_date as "earlyStartDate",early_finish_date as "earlyFinishDate",late_finish_date as "lateFinishDate",total_float as "totalFloat" from schedule_results_uuid_rows where project_id=$1 and run_id=$2`,
          [projectId, project?.currentScheduleRun?.id ?? null],
        )
      : [];
  const taskEdges = await manager.find(TaskDependency, {
    relations: { predecessor: true, successor: true },
    select: {
      predecessor: { id: true, pkid: true },
      successor: { id: true, pkid: true },
    },
    where: { project: { id: projectId } },
  });
  const entryEdges = await manager.find(ChecklistDependency, {
    relations: { predecessor: true, successor: true },
    select: {
      predecessor: { id: true, pkid: true },
      successor: { id: true, pkid: true },
    },
    where: { project: { id: projectId } },
  });
  const entries = await manager.find(ChecklistEntry, {
    relations: { linkedChildTask: true, task: true },
    select: {
      linkedChildTask: { id: true, pkid: true },
      task: { id: true, pkid: true },
    },
    where: {
      project: { id: projectId },
      deletedAt: IsNull(),
    },
  });
  const tasks = await queryRows<{ id: string; parentTaskId: string | null }>(
    manager,
    'select id,parent_task_id as "parentTaskId" from tasks_uuid_rows where project_id=$1 and deleted_at is null',
    [projectId],
  );
  const stages = new Map<string, string | null>(
    [...progress.tasks].map(([id, value]) => [id, value.stage]),
  );
  for (const entry of entries)
    stages.set(
      entry.id,
      (entry.linkedChildTask?.id ?? null)
        ? (progress.tasks.get(entry.linkedChildTask!.id)?.stage ?? null)
        : entry.effectiveStage,
    );
  const result = new Map<string, string[]>();
  const add = (id: string, warning: string) => {
    const warnings = result.get(id) ?? [];
    if (!warnings.includes(warning)) warnings.push(warning);
    result.set(id, warnings);
  };
  const branches = new Map(
    entries.map((entry) => [entry.id, entry.linkedChildTask?.id ?? null]),
  );
  const affected = new Set<string>();
  for (const edge of [...taskEdges, ...entryEdges])
    if (
      stages.has(edge.predecessor!.id) &&
      stages.get(edge.predecessor!.id) !== 'DONE'
    ) {
      add(edge.successor!.id, 'UNFINISHED_PREDECESSOR');
      affected.add(branches.get(edge.successor!.id) ?? edge.successor!.id);
    }
  const queue = [...affected];
  for (let index = 0; index < queue.length; index++)
    for (const child of tasks.filter(
      (task) => task.parentTaskId === queue[index],
    ))
      if (!affected.has(child.id)) {
        affected.add(child.id);
        queue.push(child.id);
      }
  for (const id of affected) add(id, 'UNFINISHED_PREDECESSOR');
  for (const entry of entries)
    if (affected.has(entry.task!.id)) add(entry.id, 'UNFINISHED_PREDECESSOR');
  for (const output of outputs) {
    const id = output.taskId ?? output.checklistEntryId;
    if (!id || stages.get(id) === 'DONE') continue;
    if (today < output.earlyStartDate) add(id, 'BEFORE_PLANNED_START');
    if (today > output.earlyFinishDate) add(id, 'PLANNED_FINISH_PASSED');
    if (today > output.lateFinishDate || Number(output.totalFloat) < 0)
      add(id, 'DEADLINE_RISK');
  }
  return result;
}
