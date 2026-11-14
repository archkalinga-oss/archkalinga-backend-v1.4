import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { ProjectCalendarException } from '../../entities/project-calendar-exception.entity.js';
import { ProjectCalendar } from '../../entities/project-calendar.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import type {
  DependencyType,
  IScheduleCalculationInput,
  IScheduleTarget,
} from '../../rules/scheduling/types.js';

export async function loadScheduleInput(
  manager: EntityManager,
  projectId: string,
): Promise<{ input: IScheduleCalculationInput; revision: number }> {
  const project = requireFound(
    await manager.findOneBy(Project, { id: projectId }),
  );
  const calendar = await manager.findOneBy(ProjectCalendar, {
    project: { id: projectId },
  });
  const exceptions = calendar
    ? await manager.find(ProjectCalendarException, {
        where: { calendar: { id: calendar.id } },
        take: 3661,
      })
    : [];
  const tasks = await manager.find(Task, {
    select: { parentTask: { id: true, pkid: true } },
    relations: { parentTask: true },
    where: { project: { id: projectId }, deletedAt: IsNull() },
    take: 2001,
  });
  const entries = await manager.find(Checklist, {
    select: {
      task: { id: true, pkid: true },
      linkedChildTask: { id: true, pkid: true },
    },
    relations: { task: true, linkedChildTask: true },
    where: { project: { id: projectId }, deletedAt: IsNull() },
    take: 2001,
  });
  const dependencies = [
    ...(await manager.find(TaskDependency, {
      select: {
        predecessor: { id: true, pkid: true },
        successor: { id: true, pkid: true },
      },
      relations: { predecessor: true, successor: true },
      where: { project: { id: projectId } },
      take: 10001,
    })),
    ...(await manager.find(ChecklistDependency, {
      relations: { predecessor: true, successor: true },
      select: {
        predecessor: { id: true, pkid: true },
        successor: { id: true, pkid: true },
      },
      where: { project: { id: projectId } },
      take: 10001,
    })),
  ];
  if (
    tasks.length + entries.length > 2000 ||
    dependencies.length > 10000 ||
    exceptions.length > 3660
  )
    throw new DomainError('SCHEDULE_GRAPH_LIMIT', 422);
  const items: IScheduleTarget[] = [
    ...tasks.map((task) => ({
      ...fields(task),
      id: task.id,
      kind: 'task' as const,
      projectId,
      parentTaskId: task.parentTask?.id ?? undefined,
    })),
    ...entries.map((entry) => ({
      ...fields(entry),
      id: entry.id,
      kind: 'checklist' as const,
      projectId,
      parentTaskId: entry.task!.id,
      branchedToTaskId: entry.linkedChildTask?.id ?? undefined,
    })),
  ];
  return {
    revision: project.scheduleInputRevision,
    input: {
      projectId,
      startDate:
        project.plannedStartDate ??
        project.createdAt.toISOString().slice(0, 10),
      requiredFinishDate: project.requiredFinishDate ?? undefined,
      calendar: {
        timezone: calendar?.timezone ?? 'UTC',
        workingWeekdays: calendar?.workWeek ?? [1, 2, 3, 4, 5],
        hoursPerDay: Number(calendar?.hoursPerDay ?? 8),
        exceptions: exceptions.map((row) => ({
          date: row.date,
          working: row.working,
        })),
      },
      items,
      dependencies: dependencies.map((edge) => ({
        id: edge.id,
        predecessorId: edge.predecessor!.id,
        successorId: edge.successor!.id,
        type: dependencyType(edge.type),
        lagDays: Number(edge.lagDays),
      })),
    },
  };
}

function dependencyType(value: string): DependencyType {
  if (value === 'FS' || value === 'SS' || value === 'FF' || value === 'SF')
    return value;
  throw new DomainError('INVALID_DEPENDENCY_TYPE');
}

function fields(row: {
  durationDays: string | null;
  earliestStartDate: string | null;
  manualStartDate: string | null;
  manualFinishDate: string | null;
}) {
  return {
    durationDays: Number(row.durationDays ?? 1),
    earliestStart: row.earliestStartDate ?? undefined,
    manualStart: row.manualStartDate ?? undefined,
    manualFinish: row.manualFinishDate ?? undefined,
  };
}
