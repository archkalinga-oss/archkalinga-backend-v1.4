import type { EntityManager } from 'typeorm';
import { Task } from '../../entities/task.entity.js';

/** Public UUID resolution stays project scoped; callers retain the same transaction. */
export function findTaskByPublicId(
  manager: EntityManager,
  projectId: string,
  taskId: string,
): Promise<Task | null> {
  return taskWithPublicRelations(manager)
    .where('task.id = :taskId', { taskId })
    .andWhere(
      'task.project_pkid = (select pkid from projects where id = :projectId)',
      { projectId },
    )
    .getOne();
}

/** Task responses need related identities, never complete related user rows. */
export function taskWithPublicRelations(manager: EntityManager) {
  return manager
    .createQueryBuilder(Task, 'task')
    .leftJoin('task.project', 'project')
    .addSelect(['project.pkid', 'project.id'])
    .leftJoin('task.parentTask', 'parent')
    .addSelect(['parent.pkid', 'parent.id'])
    .leftJoin('task.reportee', 'reportee')
    .addSelect(['reportee.pkid', 'reportee.id'])
    .leftJoin('task.createdBy', 'creator')
    .addSelect(['creator.pkid', 'creator.id'])
    .leftJoin('task.taskType', 'taskType')
    .addSelect(['taskType.pkid', 'taskType.id'])
    .leftJoin('task.priority', 'priority')
    .addSelect(['priority.pkid', 'priority.id'])
    .leftJoin('task.severity', 'severity')
    .addSelect(['severity.pkid', 'severity.id']);
}
