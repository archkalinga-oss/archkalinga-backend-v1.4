import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectLabel } from '../../../projects/entities/project-label.entity.js';
import { ProjectPriority } from '../../../projects/entities/project-priority.entity.js';
import { ProjectSeverity } from '../../../projects/entities/project-severity.entity.js';
import { ProjectTaskType } from '../../../projects/entities/project-task-type.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import { Task } from '../../entities/task.entity.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { validateTaskClassifications } from '../../queries/tasks/validate-task-classifications.js';

import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import type { ClassifyTaskDto } from '../../dtos/tasks/task-structure.dto.js';

export async function classifyTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  classifyTaskDto: ClassifyTaskDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, classifyTaskDto.expectedRevision);
  if (
    new Set(classifyTaskDto.labelIds).size !== classifyTaskDto.labelIds.length
  )
    throw new DomainError('DUPLICATE_LABEL', 400);
  await validateTaskClassifications(
    manager,
    projectId,
    classifyTaskDto,
    'INVALID_CLASSIFICATION',
  );
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const taskType = classifyTaskDto.taskTypeId
    ? requireFound(
        await manager.findOne(ProjectTaskType, {
          where: { id: classifyTaskDto.taskTypeId, project: { id: projectId } },
        }),
      )
    : null;
  const priority = classifyTaskDto.priorityId
    ? requireFound(
        await manager.findOne(ProjectPriority, {
          where: { id: classifyTaskDto.priorityId, project: { id: projectId } },
        }),
      )
    : null;
  const severity = classifyTaskDto.severityId
    ? requireFound(
        await manager.findOne(ProjectSeverity, {
          where: { id: classifyTaskDto.severityId, project: { id: projectId } },
        }),
      )
    : null;
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({ taskType, priority, severity, revision: () => 'revision + 1' })
    .where({ id: taskId })
    .execute();
  await manager.delete(TaskLabel, { task: { pkid: task.pkid } });
  for (const labelId of classifyTaskDto.labelIds) {
    const label = requireFound(
      await manager.findOne(ProjectLabel, {
        where: { id: labelId, project: { id: projectId } },
      }),
    );
    const selection = new TaskLabel();
    selection.project = task.project;
    selection.task = task;
    selection.label = label;
    await manager.save(selection);
  }
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_CLASSIFIED',
    resourceType: 'TASK',
    resourceId: taskId,
    after: classifyTaskDto,
  });
}
