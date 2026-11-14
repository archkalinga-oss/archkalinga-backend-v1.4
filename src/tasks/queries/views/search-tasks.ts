import { type EntityManager } from 'typeorm';
import { visibleTasks } from '../tasks/read-tasks.js';

import { Task } from '../../entities/task.entity.js';

import type { TaskSearchDto } from '../../dtos/views/task-search.dto.js';

export async function searchTasks(
  manager: EntityManager,
  projectId: string,
  userId: string,
  taskSearchDto: TaskSearchDto,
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
      { query: taskSearchDto.q },
    )
    .orderBy('task.rank', 'ASC')
    .addOrderBy('task.id', 'ASC')
    .skip(taskSearchDto.offset)
    .take(taskSearchDto.limit)
    .getMany();
  return { items };
}
