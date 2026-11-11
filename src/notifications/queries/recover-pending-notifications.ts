import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { deliverInbox } from '../deliver-inbox.js';

/** Repair only the signed-in recipient's current offers; delivery jobs remain independent. */
export async function recoverPendingNotifications(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  let cursor: string | null = null;
  for (;;) {
    const events: { id: string }[] = await queryRows<{ id: string }>(
      manager,
      `with recipient as (
 select id,email,email_verified_at from users_uuid_rows where id=$1 and disabled_at is null
), pending as (
 select i.id,'WORKSPACE_INVITE' as resource_type,'WORKSPACE_INVITED' as event_type
 from workspace_invites_uuid_rows i
 join workspaces_uuid_rows w on w.id=i.workspace_id and w.archived_at is null
 join recipient u on u.email=lower(i.email) and u.email_verified_at is not null
 where i.status='PENDING' and i.expires_at>now() and (i.intended_user_id is null or i.intended_user_id=u.id)
 union all
 select i.id,'PROJECT_INVITE','PROJECT_INVITED' from project_invites_uuid_rows i
 join projects_uuid_rows p on p.id=i.project_id and p.archived_at is null
 join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
 join recipient u on u.email=lower(i.email) and u.email_verified_at is not null
 where i.status='PENDING' and i.expires_at>now() and (i.intended_user_id is null or i.intended_user_id=u.id)
 union all
 select a.id,'TASK_ASSIGNMENT','TASK_ASSIGNMENT_REQUESTED' from task_assignees_uuid_rows a
 join recipient u on u.id=a.user_id
 join tasks_uuid_rows t on t.id=a.task_id and t.deleted_at is null
 join projects_uuid_rows p on p.id=a.project_id and p.archived_at is null
 join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
 where a.status='PENDING'
)
select e.id from pending r cross join lateral (
 select id from audit_events_uuid_rows where resource_id=r.id and resource_type=r.resource_type and event_type=r.event_type
 order by created_at desc,id desc limit 1
) e where ($2::uuid is null or e.id>$2)
 and not exists(select 1 from notifications_uuid_rows n where n.user_id=$1 and n.source_event_id=e.id and n.kind=r.event_type)
order by e.id limit 100`,
      [userId, cursor],
    );
    for (const event of events) await deliverInbox(manager, event.id);
    if (events.length < 100) return;
    cursor = events.at(-1)?.id ?? null;
  }
}
