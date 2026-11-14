import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectPriority } from '../../../projects/entities/project-priority.entity.js';
import { ProjectSeverity } from '../../../projects/entities/project-severity.entity.js';
import { ProjectTaskType } from '../../../projects/entities/project-task-type.entity.js';
import type { Task } from '../../entities/task.entity.js';
import type { ITaskDefinitionPatch } from '../../interfaces/task-definition-patch.interface.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { validateTaskClassifications } from '../../queries/tasks/validate-task-classifications.js';

export async function saveTaskDefinitionFields(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  definitionPatch: ITaskDefinitionPatch,
): Promise<void> {
  await validateTaskClassifications(
    manager,
    projectId,
    definitionPatch,
    'INVALID_CLASSIFICATION',
  );
  const taskEntity = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  applyTaskDefinitionFields(taskEntity, definitionPatch);
  await applyTaskClassifications(
    manager,
    projectId,
    taskEntity,
    definitionPatch,
  );
  await manager.save(taskEntity);
}

function applyTaskDefinitionFields(
  taskEntity: Task,
  definitionPatch: ITaskDefinitionPatch,
): void {
  if (definitionPatch.title !== undefined)
    taskEntity.title = definitionPatch.title;
  if (definitionPatch.description !== undefined)
    taskEntity.description = definitionPatch.description;
  if (definitionPatch.rank !== undefined)
    taskEntity.rank = definitionPatch.rank;
  if (definitionPatch.durationDays !== undefined)
    taskEntity.durationDays = String(definitionPatch.durationDays);
  if (definitionPatch.earliestStartDate !== undefined)
    taskEntity.earliestStartDate = definitionPatch.earliestStartDate;
  if (definitionPatch.manualStartDate !== undefined)
    taskEntity.manualStartDate = definitionPatch.manualStartDate;
  if (definitionPatch.manualFinishDate !== undefined)
    taskEntity.manualFinishDate = definitionPatch.manualFinishDate;
  if (
    taskEntity.manualStartDate &&
    taskEntity.manualFinishDate &&
    taskEntity.manualFinishDate < taskEntity.manualStartDate
  )
    throw new DomainError('INVALID_MANUAL_SCHEDULE', 400);
}

async function applyTaskClassifications(
  manager: EntityManager,
  projectId: string,
  taskEntity: Task,
  definitionPatch: ITaskDefinitionPatch,
): Promise<void> {
  if (definitionPatch.taskTypeId !== undefined)
    taskEntity.taskType =
      definitionPatch.taskTypeId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectTaskType, {
              id: definitionPatch.taskTypeId,
              project: { id: projectId },
            }),
          );
  if (definitionPatch.priorityId !== undefined)
    taskEntity.priority =
      definitionPatch.priorityId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectPriority, {
              id: definitionPatch.priorityId,
              project: { id: projectId },
            }),
          );
  if (definitionPatch.severityId !== undefined)
    taskEntity.severity =
      definitionPatch.severityId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectSeverity, {
              id: definitionPatch.severityId,
              project: { id: projectId },
            }),
          );
}
