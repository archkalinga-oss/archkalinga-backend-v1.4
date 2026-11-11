import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';

export async function reconciliationVersion(
  manager: EntityManager,
  userId: string,
): Promise<string> {
  const rows = await queryRows<{ version: string }>(
    manager,
    `select md5(jsonb_build_array(
 (select count(*) from audit_events_uuid_rows e where e.actor_user_id=$1 or e.workspace_id in (select workspace_id from workspace_members_uuid_rows where user_id=$1)),
 (select jsonb_agg(jsonb_build_array(n.id,n.read_at,n.dismissed_at) order by n.id) from notifications_uuid_rows n where n.user_id=$1),
 (select jsonb_agg(jsonb_build_array(m.id,m.active,m.role_id,r.permissions,w.archived_at) order by m.id) from workspace_members_uuid_rows m join workspace_roles_uuid_rows r on r.id=m.role_id join workspaces_uuid_rows w on w.id=m.workspace_id where m.user_id=$1),
 (select jsonb_agg(jsonb_build_array(m.id,m.active,m.role_id,r.permissions,p.archived_at) order by m.id) from project_memberships_uuid_rows m join project_roles_uuid_rows r on r.id=m.role_id join projects_uuid_rows p on p.id=m.project_id where m.user_id=$1),
 (select jsonb_agg(jsonb_build_array(a.id,a.status,a.revision,t.deleted_at,p.archived_at,w.archived_at) order by a.id) from task_assignees_uuid_rows a join tasks_uuid_rows t on t.id=a.task_id join projects_uuid_rows p on p.id=a.project_id join workspaces_uuid_rows w on w.id=p.workspace_id where a.user_id=$1)
 )::text) as version`,
    [userId],
  );
  return rows[0]?.version ?? '';
}
