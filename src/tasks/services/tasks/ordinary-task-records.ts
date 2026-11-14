import type { EntityManager } from 'typeorm';
import type { ActivityInput } from '../../../activity/interfaces/activity-input.js';
import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import type { ITaskCreationContext } from '../../interfaces/task-creation-context.interface.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { validateTaskClassifications } from '../../queries/tasks/validate-task-classifications.js';
import { validateTaskDependencies } from '../../queries/tasks/validate-task-dependencies.js';

import { DomainError } from '../../../common/errors/domain-error.js';
import {
  hasPermission,
  requireManager,
  requireProjectAccess,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { publicTaskFields } from '../../queries/tasks/public-task-fields.js';
import { saveNewTaskRecords } from './save-new-task-records.js';

export async function persistOrdinaryTask(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  persistenceInput: ITaskPersistenceInput,
  context: ITaskCreationContext,
) {
  const { access, assigneeUserIds } = context;
  if (persistenceInput.parentTaskId) {
    requireManager(
      await requireTaskAccess(
        manager,
        projectId,
        persistenceInput.parentTaskId,
        actorUserId,
      ),
    );

    await assertOpenParent(manager, projectId, persistenceInput.parentTaskId);
  } else if (!hasPermission(access.permissions, 'tasks.create')) {
    throw new DomainError('TASK_CREATION_FORBIDDEN', 403);
  }

  await validateTaskClassifications(manager, projectId, persistenceInput);
  await validateTaskDependencies(
    manager,
    projectId,
    actorUserId,
    persistenceInput,
  );

  const { task: taskEntity, checklistEntries } = await saveNewTaskRecords(
    manager,
    {
      projectId,
      actorUserId,
      input: persistenceInput,
      assigneeUserIds,
    },
  );

  const creationActivity: ActivityInput = {
    projectId,
    actorUserId,
    taskId: taskEntity.id,
    eventType: 'TASK_CREATED',
    resourceType: 'TASK',
    resourceId: taskEntity.id,
    after: publicTaskFields(taskEntity),
    metadata: {
      manualScheduleReason: persistenceInput.manualScheduleReason ?? null,
    },
  };
  return { task: taskEntity, activity: creationActivity, checklistEntries };
}

/** Transaction-level creation contributes an event; the submission owns completion. */
export async function createOrdinarySubmissionTask(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  createTaskDto: TaskSubmissionDto,
) {
  const access = await requireProjectAccess(manager, projectId, actorUserId);
  const assigneeUserIds = await resolveTaskAssignees(
    manager,
    projectId,
    createTaskDto.task,
  );
  // Classification/schedule form fields follow the initial TASK_CREATED snapshot, as before.
  const persistenceInput: ITaskPersistenceInput = {
    title: createTaskDto.task.title,
    description: createTaskDto.task.description,
    parentTaskId: createTaskDto.task.parentTaskId,
    checklist: createTaskDto.checklists.map(({ title, description }) => ({
      title,
      description,
    })),
    dependencies: [],
  };
  const {
    task: taskEntity,
    activity: creationActivity,
    checklistEntries,
  } = await persistOrdinaryTask(
    manager,
    projectId,
    actorUserId,
    persistenceInput,
    { access, assigneeUserIds },
  );
  return {
    taskId: taskEntity.id,
    activities: [creationActivity],
    checklistEntries,
  };
}
