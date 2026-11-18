import type { EntityManager } from 'typeorm';
import { AuditEvent } from '../../../activity/entities/audit-event.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskScheduleCalculationRun } from '../../entities/task-schedule-calculation-run.entity.js';

export async function readScheduleRun(
  manager: EntityManager,
  projectId: string,
  runId: string,
) {
  const run = requireFound(
    await manager.findOne(TaskScheduleCalculationRun, {
      where: { id: runId, project: { id: projectId } },
      relations: { project: true, actor: true },
      select: {
        project: { pkid: true, id: true },
        actor: { pkid: true, id: true },
      },
    }),
  );
  return {
    id: run.id,
    projectId: requireFound(run.project).id,
    inputRevision: run.inputRevision,
    actorUserId: requireFound(run.actor).id,
    trigger: run.trigger,
    algorithmVersion: run.algorithmVersion,
    status: run.status,
    inputSnapshot: run.inputSnapshot,
    summary: run.summary,
    errors: run.errors,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    createdAt: run.createdAt,
  };
}

export async function listScheduleRuns(
  manager: EntityManager,
  projectId: string,
  page: { limit: number; offset: number },
) {
  const runs = await manager.find(TaskScheduleCalculationRun, {
    where: { project: { id: projectId } },
    order: { inputRevision: 'DESC' },
    take: page.limit,
    skip: page.offset,
  });
  return runs.map((run) => ({
    id: run.id,
    inputRevision: run.inputRevision,
    trigger: run.trigger,
    algorithmVersion: run.algorithmVersion,
    status: run.status,
    finishedAt: run.finishedAt,
  }));
}

export async function listScheduleOverrides(
  manager: EntityManager,
  projectId: string,
  page: { limit: number; offset: number; taskId?: string },
) {
  const events = await manager.find(AuditEvent, {
    where: {
      project: { id: projectId },
      eventType: 'SCHEDULE_OVERRIDE',
      ...(page.taskId ? { task: { id: page.taskId } } : {}),
    },
    relations: { workspace: true, project: true, actor: true, task: true },
    select: {
      workspace: { pkid: true, id: true },
      project: { pkid: true, id: true },
      actor: { pkid: true, id: true },
      task: { pkid: true, id: true },
    },
    order: { createdAt: 'DESC', id: 'ASC' },
    take: page.limit,
    skip: page.offset,
  });
  return events.map((event) => ({
    id: event.id,
    workspaceId: event.workspace?.id ?? null,
    projectId: event.project?.id ?? null,
    actorUserId: event.actor?.id ?? null,
    actorSnapshot: event.actorSnapshot,
    eventType: event.eventType,
    resourceType: event.resourceType,
    resourceId: event.resourceId,
    visibility: event.visibility,
    taskId: event.task?.id ?? null,
    before: event.before,
    after: event.after,
    metadata: event.metadata,
    createdAt: event.createdAt,
  }));
}
