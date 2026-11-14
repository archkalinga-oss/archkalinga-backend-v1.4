import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { requireActiveProjectUsers } from '../../queries/shared/access.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { taskUserReferences } from '../../queries/shared/task-user-references.js';

/** Called in the original completion phase, before final scheduling and the saved receipt. */
export async function changeTaskReporteeFromMembership(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  reporteeMembershipId: string,
): Promise<void> {
  const taskEntity = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const reporteeUserIds = await resolveMemberships(manager, projectId, [
    reporteeMembershipId,
  ]);
  await requireActiveProjectUsers(manager, projectId, reporteeUserIds);
  taskEntity.reportee = requireFound(
    (await taskUserReferences(manager, reporteeUserIds)).get(
      requireFound(reporteeUserIds[0]),
    ),
  );
  await manager.save(taskEntity);
}
