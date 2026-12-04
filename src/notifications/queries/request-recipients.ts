import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { ChangeRequest } from '../../change-requests/entities/change-request.entity.js';
import { changeRequestRead } from '../../change-requests/queries/relation-reads.js';
import { routeTask } from '../../change-requests/queries/request-route.js';
import type { DeliveryEvent } from '../interfaces/delivery-event.js';

export async function requestRecipients(
  manager: EntityManager,
  event: DeliveryEvent,
): Promise<string[]> {
  const rows = await queryRows<{ id: string }>(
    manager,
    `select id from change_requests_uuid_rows where id=case when $2='CHANGE_REQUEST_MESSAGE' then (select change_request_id from change_request_thread_messages_uuid_rows where id=$1) else $1::uuid end`,
    [event.resource_id, event.resource_type],
  );
  if (!rows[0] || !event.project_id) return [];
  const request = await manager.findOne(ChangeRequest, {
    ...changeRequestRead,
    where: { id: rows[0].id, project: { id: event.project_id } },
  });
  if (!request) return [];
  if (event.event_type !== 'CHANGE_REQUEST_CREATED')
    return [
      request.createdBy?.id,
      ...request.route.map((level) => level.userId),
      typeof event.metadata?.recipientUserId === 'string'
        ? event.metadata.recipientUserId
        : undefined,
    ].filter((id): id is string => Boolean(id));
  if (typeof event.metadata?.recipientUserId === 'string')
    return [event.metadata.recipientUserId];
  if (request.currentLevel === -1)
    return request.createdBy ? [request.createdBy.id] : [];
  const level = request.route[request.currentLevel];
  if (!level) return [];
  const task = await routeTask(manager, event.project_id, level.taskId);
  return task.reportee ? [task.reportee.id] : [];
}
