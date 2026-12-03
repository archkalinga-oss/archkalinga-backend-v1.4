import { requestVisibilitySql } from '../../../change-requests/queries/request-visibility-sql.js';
import { resolveUser } from '../../../users/queries/resolve-user.js';
import { Brackets, type EntityManager } from 'typeorm';
import { AuditEvent } from '../../../activity/entities/audit-event.entity.js';
import { visibleTasks } from '../tasks/read-tasks.js';

import { hasPermission, requireProjectAccess } from '../shared/access.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

export async function listProjectActivity(
  manager: EntityManager,
  projectId: string,
  userId: string,
  taskPageDto: TaskPageDto,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const visible = (await visibleTasks(manager, projectId, userId)).map(
    (task) => task.id,
  );
  const user = await resolveUser(manager, userId);
  const canReadAll = hasPermission(access.permissions, 'tasks.read_all');
  const query = manager
    .createQueryBuilder(AuditEvent, 'event')
    .innerJoin('event.project', 'project', 'project.id = :projectId', {
      projectId,
    })
    .leftJoin('event.actor', 'actor')
    .leftJoin('event.task', 'task')
    .select('event.id', 'id')
    .addSelect('event.eventType', 'eventType')
    .addSelect('actor.id', 'actorUserId')
    .addSelect('event.createdAt', 'createdAt')
    .addSelect('task.id', 'taskId')
    .addSelect('event.resourceId', 'resourceId')
    .addSelect(
      "CASE WHEN event.eventType = 'CHECKLIST_REOPENED' OR event.eventType LIKE 'CHANGE_REQUEST_%' THEN event.metadata->>'reason' ELSE NULL END",
      'reason',
    )
    .where('event.visibility <> :security', { security: 'SECURITY' })
    .andWhere(
      new Brackets((where) => {
        if (visible.length)
          where.where('task.id IN (:...visible)', { visible });
        else where.where('1 = 0');
        if (canReadAll) where.orWhere('event.task IS NULL');
      }),
    )
    .andWhere(
      `(event.event_type not like 'CHANGE_REQUEST_%' or exists(
      select 1 from change_requests request where request.project_pkid=event.project_pkid
      and request.id=case when event.resource_type='CHANGE_REQUEST_MESSAGE' then
        (select r.id from change_request_thread_messages m join change_requests r on r.pkid=m.change_request_pkid where m.id=event.resource_id and m.project_pkid=event.project_pkid)
        else event.resource_id end and (${requestVisibilitySql})))`,
      { userPkid: user.pkid, userId },
    )
    .orderBy('event.createdAt', 'DESC')
    .addOrderBy('event.id', 'DESC')
    .offset(taskPageDto.offset)
    .limit(taskPageDto.limit);
  return query.getRawMany<{
    id: string;
    eventType: string;
    actorUserId: string | null;
    createdAt: Date;
    taskId: string | null;
    resourceId: string | null;
    reason: string | null;
  }>();
}
