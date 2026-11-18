import type { EntityManager } from 'typeorm';
import {
  requireFound,
  DomainError,
} from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { ScheduleTargetKind } from '../../queries/scheduling/schedule-access.js';
import { readScheduleTarget } from './schedule-input-records.js';

/** The receipt is historical; current reflects this authorized transaction's state. */
export async function scheduleWriteResponse(
  manager: EntityManager,
  projectId: string,
  receipt: unknown,
  replayed: boolean,
  target?: { kind: ScheduleTargetKind; id: string },
) {
  if (
    !receipt ||
    typeof receipt !== 'object' ||
    !('runId' in receipt) ||
    typeof receipt.runId !== 'string' ||
    !('inputRevision' in receipt) ||
    typeof receipt.inputRevision !== 'number'
  )
    throw new DomainError('INVALID_SAVED_SCHEDULE_RESULT', 500);
  const project = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      relations: { currentScheduleRun: true },
      select: {
        pkid: true,
        id: true,
        revision: true,
        scheduleInputRevision: true,
        currentScheduleRun: { id: true, pkid: true },
      },
    }),
  );
  const item = target
    ? await readScheduleTarget(manager, projectId, target.kind, target.id)
    : null;
  return {
    runId: receipt.runId,
    inputRevision: receipt.inputRevision,
    ...('dependencyId' in receipt && typeof receipt.dependencyId === 'string'
      ? { dependencyId: receipt.dependencyId }
      : {}),
    ...('projectRevision' in receipt &&
    typeof receipt.projectRevision === 'number'
      ? { projectRevision: receipt.projectRevision }
      : {}),
    receipt,
    replayed,
    current: {
      runId: project.currentScheduleRun?.id ?? null,
      inputRevision: project.scheduleInputRevision,
      projectRevision: project.revision,
      target:
        item && target
          ? {
              id: item.id,
              kind: target.kind,
              revision: item.revision,
              durationDays: Number(item.durationDays),
              earliestStartDate: item.earliestStartDate,
              manualStartDate: item.manualStartDate,
              manualFinishDate: item.manualFinishDate,
            }
          : null,
    },
  };
}
