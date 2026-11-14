import { randomUUID } from 'node:crypto';
import { In, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { copyPublicJson } from '../../../common/serializers/public-json.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { ScheduleResult as ScheduleResultEntity } from '../../entities/schedule-result.entity.js';
import { TaskScheduleCalculationRun } from '../../entities/task-schedule-calculation-run.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { IScheduleCalculationInput } from '../../interfaces/schedule-calculation-input.interface.js';
import type { IScheduleCalculationResult } from '../../interfaces/schedule-calculation-result.interface.js';
import { createWorkingCalendar } from '../../rules/scheduling/calendar.js';

export async function saveScheduleRun(
  manager: EntityManager,
  projectId: string,
  userId: string,
  trigger: string,
  revision: number,
  calculationInput: IScheduleCalculationInput,
  calculationResult: IScheduleCalculationResult,
) {
  const projectEntity = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      select: { pkid: true, id: true },
    }),
  );
  const actorEntity = requireFound(
    await manager.findOne(User, {
      where: { id: userId },
      select: { pkid: true, id: true },
    }),
  );
  const scheduleRunId = randomUUID();
  const scheduleRunEntity = new TaskScheduleCalculationRun();
  scheduleRunEntity.id = scheduleRunId;
  scheduleRunEntity.project = projectEntity;
  scheduleRunEntity.actor = actorEntity;
  scheduleRunEntity.trigger = trigger;
  scheduleRunEntity.inputRevision = revision + 1;
  scheduleRunEntity.algorithmVersion = calculationResult.algorithmVersion;
  scheduleRunEntity.status = 'SUCCEEDED';
  scheduleRunEntity.inputSnapshot = copyPublicJson({
    ...calculationInput,
    provenance: { trigger },
    manualOverrides: calculationInput.items
      .filter((item) => item.manualStart || item.manualFinish)
      .map((item) => ({
        id: item.id,
        kind: item.kind,
        manualStart: item.manualStart ?? null,
        manualFinish: item.manualFinish ?? null,
      })),
  });
  scheduleRunEntity.summary = {
    projectFinish: calculationResult.projectFinish,
    itemCount: calculationResult.items.length,
  };
  const clock = requireFound(
    await manager
      .createQueryBuilder(Project, 'project')
      .select('CURRENT_TIMESTAMP', 'now')
      .where('project.id = :projectId', { projectId })
      .getRawOne<{ now: Date }>(),
  );
  scheduleRunEntity.finishedAt = clock.now;
  await manager.save(scheduleRunEntity);
  return requireFound(
    await manager.findOne(TaskScheduleCalculationRun, {
      where: { id: scheduleRunId },
      select: { id: true, pkid: true },
    }),
  );
}

export async function saveScheduleResults(
  manager: EntityManager,
  projectId: string,
  scheduleRunEntity: TaskScheduleCalculationRun,
  calculationInput: IScheduleCalculationInput,
  calculationResult: IScheduleCalculationResult,
) {
  const projectEntity = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      select: { pkid: true, id: true },
    }),
  );
  const taskIds = calculationResult.items
    .filter((item) => item.kind === 'task')
    .map((item) => item.id);
  const entryIds = calculationResult.items
    .filter((item) => item.kind === 'checklist')
    .map((item) => item.id);
  const tasks = new Map(
    (taskIds.length
      ? await manager.find(Task, {
          where: { project: { id: projectId }, id: In(taskIds) },
          select: { id: true, pkid: true },
        })
      : []
    ).map((row) => [row.id, row]),
  );
  const entries = new Map(
    (entryIds.length
      ? await manager.find(Checklist, {
          where: { project: { id: projectId }, id: In(entryIds) },
          select: { id: true, pkid: true },
        })
      : []
    ).map((row) => [row.id, row]),
  );
  const calendar = createWorkingCalendar(
    calculationInput.calendar,
    calculationInput.startDate,
  );
  for (const item of calculationResult.items) {
    const row = new ScheduleResultEntity();
    row.project = projectEntity;
    row.run = scheduleRunEntity;
    row.task = item.kind === 'task' ? requireFound(tasks.get(item.id)) : null;
    row.checklistEntry =
      item.kind === 'checklist' ? requireFound(entries.get(item.id)) : null;
    row.earlyStartDate = item.earlyStart;
    row.earlyFinishDate = item.earlyFinish;
    row.lateStartDate = item.lateStart;
    row.lateFinishDate = item.lateFinish;
    row.earlyStartOffset = String(calendar.indexOf(item.earlyStart));
    row.earlyFinishOffset = String(calendar.indexOf(item.earlyFinish));
    row.lateStartOffset = String(calendar.indexOf(item.lateStart));
    row.lateFinishOffset = String(calendar.indexOf(item.lateFinish));
    row.totalFloat = String(item.totalFloatDays);
    row.freeFloat = String(item.freeFloatDays);
    row.critical = item.critical;
    row.explanation = {
      drivingDependencyIds: item.drivingDependencyIds,
      warnings: item.warnings,
    };
    await manager.save(row);
  }
}
