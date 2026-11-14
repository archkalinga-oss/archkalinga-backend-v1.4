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
      "CASE WHEN event.eventType = 'CHECKLIST_REOPENED' THEN event.metadata->>'reason' ELSE NULL END",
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
