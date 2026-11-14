import type { EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { Checklist } from '../../entities/checklist.entity.js';
import {
  hasPermission,
  requireProjectAccess,
  requireTaskAccess,
} from '../shared/access.js';
import { loadProjectProgress } from '../tasks/calculate-project-progress.js';

export type ScheduleTargetKind = 'task' | 'checklist';

export function targetKind(value: string): ScheduleTargetKind {
  if (value !== 'task' && value !== 'checklist')
    throw new DomainError('INVALID_TARGET_KIND', 400);
  return value;
}

export async function scheduleTargetAccess(
  manager: EntityManager,
  projectId: string,
  kind: ScheduleTargetKind,
  id: string,
  userId: string,
) {
  const entry =
    kind === 'checklist'
      ? requireFound(
          await manager.findOne(Checklist, {
            where: { id, project: { id: projectId }, deletedAt: IsNull() },
            relations: { task: true },
            select: { task: { pkid: true, id: true } },
          }),
        )
      : undefined;
  const taskId = entry ? requireFound(entry.task).id : id;
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  return access;
}

export async function requireScheduleAdmin(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  if (
    !hasPermission(access.permissions, 'scheduling.manage') ||
    !hasPermission(access.permissions, 'tasks.read_all')
  )
    throw new DomainError('SCHEDULE_ADMIN_REQUIRED', 403);
  return access;
}

export async function assertScheduleEditable(
  manager: EntityManager,
  projectId: string,
  kind: ScheduleTargetKind,
  id: string,
) {
  if (kind === 'task') {
    if (
      requireFound(
        (await loadProjectProgress(manager, projectId)).tasks.get(id),
      ).stage === 'DONE'
    )
      throw new DomainError('REOPEN_BEFORE_SCHEDULE_CHANGE');
    return;
  }
  const entry = requireFound(
    await manager.findOne(Checklist, {
      where: { id, project: { id: projectId } },
      relations: { linkedChildTask: true },
      select: {
        pkid: true,
        effectiveStage: true,
        linkedChildTask: { pkid: true, id: true },
      },
    }),
  );
  if (entry.linkedChildTask) throw new DomainError('BRANCHED_SOURCE_READ_ONLY');
  if (entry.effectiveStage === 'DONE')
    throw new DomainError('REOPEN_BEFORE_SCHEDULE_CHANGE');
}
