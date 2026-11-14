import { type EntityManager } from 'typeorm';
import { Task } from '../../entities/task.entity.js';

/** Follow a single project-scoped chain; repeated parents terminate just as the former recursive read did. */
export async function findTaskAncestors(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  options: { activeAncestorsOnly?: boolean; maxDepth?: number } = {},
) {
  const rows = await manager.find(Task, {
    where: { project: { id: projectId } },
    relations: { parentTask: true, reportee: true },
    select: {
      id: true,
      pkid: true,
      deletedAt: true,
      parentTask: { pkid: true, id: true },
      reportee: { pkid: true, id: true },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const result: Task[] = [];
  const seen = new Set<string>();
  let current = byId.get(taskId);
  while (
    current &&
    !seen.has(current.id) &&
    result.length < (options.maxDepth ?? Infinity)
  ) {
    if (result.length && options.activeAncestorsOnly && current.deletedAt)
      break;
    result.push(current);
    seen.add(current.id);
    current = byId.get(current.parentTask?.id ?? '');
  }
  return result;
}
