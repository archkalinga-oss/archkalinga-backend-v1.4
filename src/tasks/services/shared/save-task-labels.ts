import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectLabel } from '../../../projects/entities/project-label.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';

export async function saveTaskLabels(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  labelIds: string[] | undefined,
): Promise<void> {
  if (labelIds === undefined) return;
  const taskEntity = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const projectEntity = requireFound(taskEntity.project);
  if (new Set(labelIds).size !== labelIds.length)
    throw new DomainError('DUPLICATE_LABEL', 400);
  await manager.delete(TaskLabel, { task: { pkid: taskEntity.pkid } });
  for (const id of labelIds)
    await manager.insert(TaskLabel, {
      project: { pkid: projectEntity.pkid },
      task: { pkid: taskEntity.pkid },
      label: {
        pkid: requireFound(
          await manager.findOneBy(ProjectLabel, {
            id,
            project: { id: projectId },
          }),
        ).pkid,
      },
    });
}
