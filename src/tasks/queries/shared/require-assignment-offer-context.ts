import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';

/** Recipient-only offer access never grants project or task access. */
export async function requireAssignmentOfferContext(
  manager: EntityManager,
  projectId: string,
  userId: string,
): Promise<void> {
  requireFound(
    (
      await queryRows(
        manager,
        `select p.id from projects_uuid_rows p
        join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
        join users_uuid_rows u on u.id=$2 and u.disabled_at is null
        where p.id=$1 and p.archived_at is null and (exists (
          select 1 from task_assignees_uuid_rows a
          join tasks_uuid_rows t on t.id=a.task_id and t.deleted_at is null
          where a.project_id=p.id and a.user_id=u.id) or exists (
          select 1 from project_memberships_uuid_rows pm
          join workspace_members_uuid_rows wm on wm.workspace_id=w.id and wm.user_id=u.id and wm.active
          where pm.project_id=p.id and pm.user_id=u.id and pm.active))`,
        [projectId, userId],
      )
    )[0],
  );
}
