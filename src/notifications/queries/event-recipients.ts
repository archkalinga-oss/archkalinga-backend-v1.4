import { requestRecipients } from './request-recipients.js';
import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import type { DeliveryEvent } from '../interfaces/delivery-event.js';
import { invitationRecipient } from './event-visibility.js';
import {
  isInboxEvent,
  isTaskActivityEvent,
  isStatusChangeEvent,
} from '../rules/inbox-policy.js';

async function participants(
  manager: EntityManager,
  taskId: string,
): Promise<string[]> {
  const rows = await queryRows<{ id: string }>(
    manager,
    `with recursive ancestors as (select id,parent_task_id,reportee_user_id,project_id,array[id] path from tasks_uuid_rows where id=$1
 union all select t.id,t.parent_task_id,t.reportee_user_id,t.project_id,a.path||t.id from tasks_uuid_rows t join ancestors a on t.id=a.parent_task_id and t.project_id=a.project_id where t.deleted_at is null and not t.id=any(a.path) and cardinality(a.path)<2000)
 select reportee_user_id as id from ancestors union select user_id as id from task_assignees_uuid_rows where status='ACCEPTED' and task_id=$1`,
    [taskId],
  );
  return rows.map((row) => row.id);
}

export async function eventRecipients(
  manager: EntityManager,
  event: DeliveryEvent,
): Promise<string[]> {
  if (
    !isInboxEvent({ eventType: event.event_type, visibility: event.visibility })
  )
    return [];
  if (event.event_type === 'TASK_ASSIGNMENT_REQUESTED')
    return (
      await queryRows<{ id: string }>(
        manager,
        "select user_id as id from task_assignees_uuid_rows where id=$1 and status='PENDING'",
        [event.resource_id],
      )
    ).map((row) => row.id);
  if (event.resource_type.endsWith('_INVITE')) {
    const id = await invitationRecipient(manager, event);
    return id ? [id] : [];
  }
  if (!event.task_id) return [];
  let ids: string[] = [];
  if (
    isTaskActivityEvent(event.event_type) ||
    isStatusChangeEvent(event.event_type)
  ) {
    ids = await participants(manager, event.task_id);
    const submissionId =
      event.metadata?.submissionId ?? event.metadata?.acceptedAttemptId;
    if (typeof submissionId === 'string')
      ids.push(
        ...(
          await queryRows<{ id: string }>(
            manager,
            'select submitted_by_user_id as id from checklist_submissions_uuid_rows where id=$1',
            [submissionId],
          )
        ).map((row) => row.id),
      );
  } else if (event.event_type === 'TASK_REPORTEE_CHANGED')
    ids = [event.before, event.after].filter(
      (v): v is string => typeof v === 'string',
    );
  else if (event.event_type === 'TASK_ASSIGNED') {
    ids = Array.isArray(event.after)
      ? event.after.filter((v): v is string => typeof v === 'string')
      : [];
    if (Array.isArray(event.before))
      for (const value of event.before)
        if (
          value &&
          typeof value === 'object' &&
          'userId' in value &&
          typeof value.userId === 'string'
        )
          ids.push(value.userId);
  } else if (event.event_type === 'COMMENT_CREATED') {
    ids = (
      await queryRows<{ id: string }>(
        manager,
        `select author_user_id as id from task_comments_uuid_rows where deleted_at is null and (id=(select coalesce(parent_comment_id,id) from task_comments_uuid_rows where id=$1) or parent_comment_id=(select coalesce(parent_comment_id,id) from task_comments_uuid_rows where id=$1))`,
        [event.resource_id],
      )
    ).map((row) => row.id);
  } else if (event.event_type.startsWith('CHANGE_REQUEST_')) {
    ids = await requestRecipients(manager, event);
  }
  return [...new Set(ids)].filter((id) => id !== event.actor_user_id);
}
