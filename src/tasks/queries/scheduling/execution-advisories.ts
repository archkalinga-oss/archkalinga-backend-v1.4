import { IsNull, type EntityManager } from 'typeorm';
import { Project } from '../../../projects/entities/project.entity.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { ProjectCalendar } from '../../entities/project-calendar.entity.js';
import { ScheduleResult } from '../../entities/schedule-result.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { IProjectProgress } from '../../interfaces/project-progress.interface.js';

export async function executionAdvisories(
  manager: EntityManager,
  projectId: string,
  progress: IProjectProgress,
  now = new Date(),
) {
  const project = await manager.findOne(Project, {
    relations: { currentScheduleRun: true },
    select: {
      id: true,
      pkid: true,
      currentScheduleRun: { id: true, pkid: true },
    },
    where: { id: projectId },
  });
  const calendar = await manager.findOne(ProjectCalendar, {
    where: { project: { id: projectId } },
    select: { id: true, pkid: true, timezone: true },
  });
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: calendar?.timezone ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const outputs = project?.currentScheduleRun
    ? (
        await manager.find(ScheduleResult, {
          where: {
            project: { id: projectId },
            run: { id: project.currentScheduleRun.id },
          },
          relations: { task: true, checklistEntry: true },
          select: {
            pkid: true,
            task: { pkid: true, id: true },
            checklistEntry: { pkid: true, id: true },
            earlyStartDate: true,
            earlyFinishDate: true,
            lateFinishDate: true,
            totalFloat: true,
          },
        })
      ).map((row) => ({
        taskId: row.task?.id ?? null,
        checklistEntryId: row.checklistEntry?.id ?? null,
        earlyStartDate: row.earlyStartDate,
        earlyFinishDate: row.earlyFinishDate,
        lateFinishDate: row.lateFinishDate,
        totalFloat: row.totalFloat,
      }))
    : [];
  const taskEdges = await manager.find(TaskDependency, {
    relations: { predecessor: true, successor: true },
    select: {
      id: true,
      pkid: true,
      predecessor: { id: true, pkid: true },
      successor: { id: true, pkid: true },
    },
    where: { project: { id: projectId } },
  });
  const entryEdges = await manager.find(ChecklistDependency, {
    relations: { predecessor: true, successor: true },
    select: {
      id: true,
      pkid: true,
      predecessor: { id: true, pkid: true },
      successor: { id: true, pkid: true },
    },
    where: { project: { id: projectId } },
  });
  const entries = await manager.find(Checklist, {
    relations: { linkedChildTask: true, task: true },
    select: {
      id: true,
      pkid: true,
      effectiveStage: true,
      linkedChildTask: { id: true, pkid: true },
      task: { id: true, pkid: true },
    },
    where: {
      project: { id: projectId },
      deletedAt: IsNull(),
    },
  });
  const tasks = (
    await manager.find(Task, {
      where: { project: { id: projectId }, deletedAt: IsNull() },
      relations: { parentTask: true },
      select: { pkid: true, id: true, parentTask: { pkid: true, id: true } },
    })
  ).map((row) => ({ id: row.id, parentTaskId: row.parentTask?.id ?? null }));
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
