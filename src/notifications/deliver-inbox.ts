import type { EntityManager } from 'typeorm';
import { queryRows } from '../database/query.js';
import type { DeliveryEvent } from './interfaces/delivery-event.js';
import { canReadEvent } from './queries/event-visibility.js';
import { eventRecipients } from './queries/event-recipients.js';

export async function deliverInbox(
  manager: EntityManager,
  eventId: string,
): Promise<void> {
  const event = (
    await queryRows<DeliveryEvent>(
      manager,
      'select * from audit_events_uuid_rows where id=$1',
      [eventId],
    )
  )[0];
  if (!event) return;
  for (const userId of await eventRecipients(manager, event)) {
    if (!(await canReadEvent(manager, event, userId))) continue;
    const invitation = event.resource_type.endsWith('_INVITE');
    const rows = await queryRows<{ id: string }>(
      manager,
      `insert into notifications(user_pkid,source_event_id,kind,project_pkid,task_pkid,title,body) values((select pkid from users where id=$1),$2,$3,(select pkid from projects where id=$4),(select pkid from tasks where id=$5),$6,$7) on conflict(user_pkid,source_event_id,kind) do nothing returning id`,
      [
        userId,
        event.id,
        event.event_type,
        invitation ? null : event.project_id,
        invitation ? null : event.task_id,
        event.event_type.toLowerCase().replaceAll('_', ' '),
        invitation
          ? 'Review your invitation email to accept or decline.'
          : event.event_type === 'TASK_ASSIGNMENT_REQUESTED'
            ? 'Review the task assignment request and accept or decline responsibility.'
            : 'Open the item to see the current details.',
      ],
    );
    if (
      rows[0] &&
      [
        'CHECKLIST_SUBMIT',
        'CHECKLIST_ACCEPT',
        'CHECKLIST_REJECT',
        'CHANGE_REQUEST_RESOLVE',
      ].includes(event.event_type)
    )
      await manager.query(
        `insert into event_deliveries(id,event_type,project_pkid,payload) values($1,'WORKFLOW_EMAIL',(select pkid from projects where id=$2),$3::jsonb) on conflict do nothing`,
        [
          rows[0].id,
          event.project_id,
          JSON.stringify({
            kind: 'WORKFLOW_EMAIL',
            userId,
            sourceEventId: event.id,
          }),
        ],
      );
  }
}
