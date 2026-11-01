import { type EntityManager } from 'typeorm';
import { visibleTasks } from '../tasks/read-tasks.js';

import { requireProjectAccess, hasPermission } from '../shared/access.js';

import { queryRows } from '../../../database/query.js';

import type { TaskPageDto } from '../../dtos/shared/task-page.dto.js';

export async function listProjectActivity(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskPageDto,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const visible = (await visibleTasks(manager, projectId, userId)).map(
    (task) => task.id,
  );
  return queryRows<{
    id: string;
    eventType: string;
    actorUserId: string | null;
    createdAt: Date;
    taskId: string | null;
  }>(
    manager,
    `select id,event_type as "eventType",actor_user_id as "actorUserId",created_at as "createdAt",task_id as "taskId" from audit_events_uuid_rows where project_id=$1 and visibility<>'SECURITY' and(task_id=any($2::uuid[]) or($3::boolean and task_id is null)) order by created_at desc,id desc offset $4 limit $5`,
    [
      projectId,
      visible,
      hasPermission(access.permissions, 'tasks.read_all'),
      input.offset,
      input.limit,
    ],
  );
}
