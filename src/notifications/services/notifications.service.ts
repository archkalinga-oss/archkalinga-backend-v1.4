import { recoverPendingNotifications } from '../queries/recover-pending-notifications.js';
import { Injectable, Inject } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { queryRows } from '../../database/query.js';
import type { ActorContext } from '../../users/interfaces/actor-context.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { In } from 'typeorm';
import { Notification } from '../entities/notification.entity.js';
import type { DeliveryEvent } from '../interfaces/delivery-event.js';
import type { NotificationQueryDto } from '../dtos/notification-query.dto.js';
import { canReadEvent } from '../queries/event-visibility.js';
import { isInboxEvent } from '../rules/inbox-policy.js';
import { lockNotificationActor } from '../queries/lock-notification-actor.js';
import { notificationDestination } from '../queries/notification-destination.js';
import { reconciliationVersion } from '../queries/reconciliation-version.js';
import { readNotificationVisibility } from '../queries/read-notification-visibility.js';

@Injectable()
export class NotificationsService {
  constructor(@Inject(Database) private readonly database: Database) {}

  private async ensurePendingInbox(actor: ActorContext): Promise<void> {
    await this.database.transaction(async (manager) => {
      await lockNotificationActor(manager, actor);
      await recoverPendingNotifications(manager, actor.userId);
    });
  }

  async list(actor: ActorContext, input: NotificationQueryDto) {
    await this.ensurePendingInbox(actor);
    return this.database.transaction(async (manager) => {
      await lockNotificationActor(manager, actor);
      const canRead = readNotificationVisibility(manager, actor.userId);
      const ids = await queryRows<{ id: string }>(
        manager,
        `select n.id from notifications_uuid_rows n where n.user_id=$1 and n.dismissed_at is null
   and ($2::uuid is null or (n.created_at,n.id)${input.sortOrder === 'ASC' ? '>' : '<'}(select created_at,id from notifications_uuid_rows where id=$2 and user_id=$1))
   and ($3::text is null or n.title ilike '%'||$3||'%') order by n.created_at ${input.sortOrder},n.id ${input.sortOrder} offset $4 limit $5`,
        [
          actor.userId,
          input.cursor ?? null,
          input.search ?? null,
          input.cursor ? 0 : input.offset,
          input.limit,
        ],
      );
      const notifications = ids.length
        ? await manager.find(Notification, {
            where: {
              id: In(ids.map((row) => row.id)),
              user: { id: actor.userId },
            },
            relations: { user: true, project: true, task: true },
            select: {
              id: true,
              sourceEventId: true,
              kind: true,
              title: true,
              body: true,
              readAt: true,
              dismissedAt: true,
              createdAt: true,
              user: { id: true },
              project: { id: true },
              task: { id: true },
            },
          })
        : [];
      const events = notifications.length
        ? await queryRows<DeliveryEvent>(
            manager,
            'select * from audit_events_uuid_rows where id=any($1::uuid[])',
            [notifications.map((notification) => notification.sourceEventId)],
          )
        : [];
      const notificationById = new Map(
        notifications.map((row) => [row.id, row]),
      );
      const eventById = new Map(events.map((row) => [row.id, row]));
      const items = [];
      for (const id of ids) {
        const notification = notificationById.get(id.id);
        if (!notification) continue;
        const event = eventById.get(notification.sourceEventId);
        if (
          !event ||
          !isInboxEvent({
            eventType: event.event_type,
            visibility: event.visibility,
          }) ||
          !(await canRead(event))
        )
          continue;
        items.push({
          id: notification.id,
          userId: notification.user!.id,
          projectId: notification.project?.id ?? null,
          taskId: notification.task?.id ?? null,
          sourceEventId: notification.sourceEventId,
          kind: notification.kind,
          title: notification.title,
          body: notification.body,
          readAt: notification.readAt,
          dismissedAt: notification.dismissedAt,
          createdAt: notification.createdAt,
          destination: await notificationDestination(manager, event),
          ...(event.resource_type.endsWith('_INVITE')
            ? {
                invitation: {
                  id: event.resource_id,
                  kind: event.resource_type,
                },
              }
            : {}),
        });
      }
      return {
        items,
        nextOffset:
          ids.length === input.limit ? input.offset + input.limit : null,
        nextCursor:
          ids.length === input.limit ? (ids.at(-1)?.id ?? null) : null,
      };
    });
  }

  async mark(
    actor: ActorContext,
    id: string,
    action: 'READ' | 'DISMISS',
  ): Promise<void> {
    await this.database.transaction(async (manager) => {
      await lockNotificationActor(manager, actor);
      const notification = await manager.findOneBy(Notification, {
        id,
        user: { id: actor.userId },
      });
      const event = notification
        ? (
            await queryRows<DeliveryEvent>(
              manager,
              'select * from audit_events_uuid_rows where id=$1',
              [notification.sourceEventId],
            )
          )[0]
        : undefined;
      if (
        !event ||
        !isInboxEvent({
          eventType: event.event_type,
          visibility: event.visibility,
        }) ||
        !(await canReadEvent(manager, event, actor.userId))
      )
        throw new DomainError('NOT_FOUND', 404);
      await manager.update(
        Notification,
        { id },
        action === 'READ'
          ? { readAt: new Date() }
          : { dismissedAt: new Date() },
      );
    });
  }

  async summary(actor: ActorContext) {
    await this.ensurePendingInbox(actor);
    return this.database.dataSource.transaction(
      'REPEATABLE READ',
      async (manager) => {
        await lockNotificationActor(manager, actor);
        const canRead = readNotificationVisibility(manager, actor.userId);
        let unreadCount = 0;
        let cursor: string | null = null;
        while (true) {
          const rows: Array<DeliveryEvent & { notification_id: string }> =
            await queryRows<DeliveryEvent & { notification_id: string }>(
              manager,
              `select e.*,n.id notification_id from notifications_uuid_rows n join audit_events_uuid_rows e on e.id=n.source_event_id where n.user_id=$1 and n.read_at is null and n.dismissed_at is null and ($2::uuid is null or n.id>$2) order by n.id limit 100`,
              [actor.userId, cursor],
            );
          for (const event of rows)
            if (
              isInboxEvent({
                eventType: event.event_type,
                visibility: event.visibility,
              }) &&
              (await canRead(event))
            )
              unreadCount++;
          if (rows.length < 100) break;
          cursor = rows.at(-1)?.notification_id ?? null;
        }
        return { unreadCount };
      },
    );
  }

  async reconcile(actor: ActorContext): Promise<string> {
    return this.database.transaction(async (manager) => {
      await lockNotificationActor(manager, actor);
      await recoverPendingNotifications(manager, actor.userId);
      return reconciliationVersion(manager, actor.userId);
    });
  }
}
