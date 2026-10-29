import {
  publicTaskDependencyFields,
  taskDependencyResponseRelations,
} from '../../../scheduling/queries/public-task-dependency-fields.js';
import {
  publicChecklistDependencyFields,
  checklistDependencyResponseRelations,
} from '../../../scheduling/queries/public-checklist-dependency-fields.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import { In, IsNull, type EntityManager } from 'typeorm';
import { visibleTasks } from '../../queries/read-tasks.js';
import { loadProjectProgress } from '../../queries/calculate-project-progress.js';
import { requireProjectAccess, hasPermission } from '../../queries/access.js';
import { Task } from '../../entities/task.entity.js';
import { ChecklistEntry } from '../../../checklists/entities/checklist-entry.entity.js';
import { TaskDependency } from '../../../scheduling/entities/task-dependency.entity.js';
import { ChecklistDependency } from '../../../scheduling/entities/checklist-dependency.entity.js';
import { queryRows } from '../../../database/query.js';
import { filterVisibleTasks } from './view-filters.js';
import { treeItems } from './tree.js';
import { checklistBoard } from './board.js';
import type {
  ProjectViewDto,
  TaskSearchDto,
  CollaborationPageDto,
} from '../dtos/collaboration.dto.js';

export async function getProjectView(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: 'tree' | 'board',
  input: ProjectViewDto,
) {
  const visible = await visibleTasks(manager, projectId, userId);
  const progress = await loadProjectProgress(manager, projectId);
  const filtered = await filterVisibleTasks(
    manager,
    projectId,
    visible,
    progress,
    input,
    kind === 'board',
  );
  if (kind === 'board')
    return checklistBoard(
      manager,
      projectId,
      userId,
      filtered,
      progress,
      input,
    );
  return {
    items: await treeItems(
      manager,
      projectId,
      visible,
      filtered.slice(input.offset, input.offset + input.limit),
      progress,
    ),
  };
}

export async function searchTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskSearchDto,
) {
  const ids = (await visibleTasks(manager, projectId, userId)).map(
    (task) => task.id,
  );
  if (!ids.length) return { items: [] };
  const items = await manager
    .createQueryBuilder(Task, 'task')
    .select(['task.id', 'task.title'])
    .where('task.id in (:...ids)', { ids })
    .andWhere(
      "to_tsvector('simple',task.title||' '||case when jsonb_typeof(task.description)='string' then task.description #>> '{}' else jsonb_path_query_array(task.description,'$.**.text')::text end) @@ plainto_tsquery('simple',:query)",
      { query: input.q },
    )
    .orderBy('task.rank', 'ASC')
    .addOrderBy('task.id', 'ASC')
    .skip(input.offset)
    .take(input.limit)
    .getMany();
  return { items };
}

export async function getProjectDependencies(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const visible = (await visibleTasks(manager, projectId, userId)).map(
    (task) => task.id,
  );
  const entries = visible.length
    ? await manager.find(ChecklistEntry, {
        where: {
          project: { id: projectId },
          task: { id: In(visible) },
          deletedAt: IsNull(),
        },
        select: { id: true },
      })
    : [];
  const tasks = visible.length
    ? await manager.find(TaskDependency, {
        ...taskDependencyResponseRelations,
        where: {
          project: { id: projectId },
          predecessor: { id: In(visible) },
          successor: { id: In(visible) },
        },
        order: { id: 'ASC' },
        take: 10001,
      })
    : [];
  const entryIds = entries.map((entry) => entry.id);
  const checklist = entryIds.length
    ? await manager.find(ChecklistDependency, {
        ...checklistDependencyResponseRelations,
        where: {
          project: { id: projectId },
          predecessor: { id: In(entryIds) },
          successor: { id: In(entryIds) },
        },
        order: { id: 'ASC' },
        take: 10001,
      })
    : [];
  if (tasks.length + checklist.length > 10000)
    throw new DomainError('DEPENDENCY_GRAPH_LIMIT', 422);
  return {
    tasks: tasks.map(publicTaskDependencyFields),
    checklist: checklist.map(publicChecklistDependencyFields),
  };
}

export async function listProjectActivity(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: CollaborationPageDto,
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
