import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ProjectPriority } from '../../../projects/entities/project-priority.entity.js';
import { ProjectSeverity } from '../../../projects/entities/project-severity.entity.js';
import { ProjectTaskType } from '../../../projects/entities/project-task-type.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';

/** Domain validation precedes this persistence step in createTask's transaction. */
export async function insertTaskEntity(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  persistenceInput: ITaskPersistenceInput,
): Promise<Task> {
  const taskEntity = new Task();
  taskEntity.project = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const actorEntity = requireFound(
    await manager.findOne(User, {
      select: { id: true, pkid: true },
      where: { id: actorUserId },
    }),
  );
  taskEntity.reportee = actorEntity;
  taskEntity.createdBy = actorEntity;
  taskEntity.parentTask = persistenceInput.parentTaskId
    ? requireFound(
        await findTaskByPublicId(
          manager,
          projectId,
          persistenceInput.parentTaskId,
        ),
      )
    : null;
  taskEntity.taskType = persistenceInput.taskTypeId
    ? requireFound(
        await manager.findOneBy(ProjectTaskType, {
          id: persistenceInput.taskTypeId,
          project: { id: projectId },
        }),
      )
    : null;
  taskEntity.priority = persistenceInput.priorityId
    ? requireFound(
        await manager.findOneBy(ProjectPriority, {
          id: persistenceInput.priorityId,
          project: { id: projectId },
        }),
      )
    : null;
  taskEntity.severity = persistenceInput.severityId
    ? requireFound(
        await manager.findOneBy(ProjectSeverity, {
          id: persistenceInput.severityId,
          project: { id: projectId },
        }),
      )
    : null;
  taskEntity.title = persistenceInput.title;
  taskEntity.description = persistenceInput.description;
  taskEntity.durationDays =
    persistenceInput.durationDays === undefined
      ? null
      : String(persistenceInput.durationDays);
  taskEntity.earliestStartDate = persistenceInput.earliestStartDate ?? null;
  taskEntity.manualStartDate = persistenceInput.manualStartDate ?? null;
  taskEntity.manualFinishDate = persistenceInput.manualFinishDate ?? null;
  await manager.save(taskEntity);
  return requireFound(
    await findTaskByPublicId(manager, projectId, taskEntity.id),
  );
}
