import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { DomainError } from '../../common/errors/domain-error.js';
import {
  requireProjectAccess,
  requireTaskAccess,
} from '../../tasks/queries/shared/access.js';
import type { DeliveryEvent } from '../interfaces/delivery-event.js';

export async function invitationRecipient(
  manager: EntityManager,
  event: Pick<DeliveryEvent, 'resource_type' | 'resource_id'>,
): Promise<string | undefined> {
  const project = event.resource_type === 'PROJECT_INVITE';
  if (!project && event.resource_type !== 'WORKSPACE_INVITE') return;
  const sql = project
    ? `select u.id from project_invites_uuid_rows i join projects_uuid_rows p on p.id=i.project_id and p.archived_at is null join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
 join users_uuid_rows u on u.email=lower(i.email) and u.disabled_at is null and u.email_verified_at is not null
 where i.id=$1 and i.status='PENDING' and i.expires_at>now() and (i.intended_user_id is null or i.intended_user_id=u.id)`
    : `select u.id from workspace_invites_uuid_rows i join workspaces_uuid_rows w on w.id=i.workspace_id and w.archived_at is null
 join users_uuid_rows u on u.email=lower(i.email) and u.disabled_at is null and u.email_verified_at is not null
 where i.id=$1 and i.status='PENDING' and i.expires_at>now() and (i.intended_user_id is null or i.intended_user_id=u.id)`;
  return (await queryRows<{ id: string }>(manager, sql, [event.resource_id]))[0]
    ?.id;
}

export async function canReadEvent(
  manager: EntityManager,
  event: DeliveryEvent,
  userId: string,
): Promise<boolean> {
  if (
    !(
      await queryRows(
        manager,
        'select id from users_uuid_rows where id=$1 and disabled_at is null',
        [userId],
      )
    ).length
  )
    return false;
  if (event.resource_type.endsWith('_INVITE'))
    return (await invitationRecipient(manager, event)) === userId;
  if (event.visibility === 'SECURITY') return event.actor_user_id === userId;
  try {
    if (event.event_type === 'TASK_ASSIGNMENT_REQUESTED')
      return (
        (
          await queryRows(
            manager,
            `select a.id from task_assignees_uuid_rows a
            join tasks_uuid_rows t on t.id=a.task_id and t.deleted_at is null
            join projects_uuid_rows p on p.id=a.project_id and p.archived_at is null
            join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null
            where a.id=$1 and a.user_id=$2 and a.status='PENDING'`,
            [event.resource_id, userId],
          )
        ).length > 0
      );
    if (event.project_id)
      await requireProjectAccess(manager, event.project_id, userId);
    if (event.event_type.startsWith('CHANGE_REQUEST_')) {
      const allowed = await queryRows(
        manager,
        `select cr.id from change_requests_uuid_rows cr join tasks_uuid_rows t on t.id=cr.task_id and t.deleted_at is null
   left join tasks_uuid_rows parent on parent.id=t.parent_task_id and parent.deleted_at is null
   where cr.id=case when $3='CHANGE_REQUEST_MESSAGE' then (select change_request_id from change_request_thread_messages_uuid_rows where id=$1) else $1::uuid end
   and cr.project_id=$2 and (t.reportee_user_id=$4 or exists(select 1 from task_assignees_uuid_rows a where a.status='ACCEPTED' and a.task_id=t.id and a.user_id=$4)
   or exists(select 1 from change_request_reviews_uuid_rows rv where rv.change_request_id=cr.id and rv.review_round=cr.review_round and rv.reviewer_user_id=$4)
   or (cr.escalated_to_user_id is not null and parent.reportee_user_id=$4))`,
        [event.resource_id, event.project_id, event.resource_type, userId],
      );
      return allowed.length > 0;
    }
    if (event.task_id && event.project_id) {
      if (event.event_type === 'TASK_DELETED') {
        const allowed = await queryRows(
          manager,
          `with recursive ancestors as (select id,parent_task_id,reportee_user_id,array[id] path from tasks_uuid_rows where id=$1 and project_id=$2
    union all select t.id,t.parent_task_id,t.reportee_user_id,a.path||t.id from tasks_uuid_rows t join ancestors a on t.id=a.parent_task_id where not t.id=any(a.path) and cardinality(a.path)<2000)
    select 1 from ancestors where reportee_user_id=$3 union all select 1 from task_assignees_uuid_rows where status='ACCEPTED' and task_id=$1 and user_id=$3
    union all select 1 from project_memberships_uuid_rows pm join project_roles_uuid_rows pr on pr.id=pm.role_id where pm.project_id=$2 and pm.user_id=$3 and pm.active and (pr.permissions ? '*' or pr.permissions ? 'tasks.read_all')`,
          [event.task_id, event.project_id, userId],
        );
        return allowed.length > 0;
      }
      await requireTaskAccess(manager, event.project_id, event.task_id, userId);
      return true;
    }
    if (event.project_id) return true;
    if (event.workspace_id)
      return (
        (
          await queryRows(
            manager,
            `select wm.id from workspace_members_uuid_rows wm join workspaces_uuid_rows w on w.id=wm.workspace_id and w.archived_at is null where wm.workspace_id=$1 and wm.user_id=$2 and wm.active`,
            [event.workspace_id, userId],
          )
        ).length > 0
      );
    return false;
  } catch (error) {
    if (error instanceof DomainError && [401, 403, 404].includes(error.status))
      return false;
    throw error;
  }
}
