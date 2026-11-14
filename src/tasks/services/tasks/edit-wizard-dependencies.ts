import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { assertScheduleEditable } from '../../queries/scheduling/schedule-access.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { readTaskFormDependencies } from '../../queries/tasks/read-task-form-dependencies.js';
import {
  sameChecklistDependencies,
  sameTaskDependencies,
} from '../../rules/tasks/same-dependencies.js';
import {
  removeWizardChecklistDependencies,
  removeWizardTaskDependencies,
} from './remove-wizard-dependencies.js';
import { linkSubmissionDependencies } from './task-submission-records.js';

export async function editWizardDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  editTaskDto: EditTaskSubmissionDto,
  checklistIdByLocalId: Map<string, string>,
): Promise<void> {
  if (
    editTaskDto.dependencies === undefined &&
    editTaskDto.taskDependencies === undefined
  )
    return;
  const dependencyInput = {
    dependencies: (editTaskDto.dependencies ?? []).map((edge) => ({
      ...edge,
      lagDays: edge.lagDays ?? 0,
    })),
    taskDependencies: (editTaskDto.taskDependencies ?? []).map((edge) => ({
      ...edge,
      lagDays: edge.lagDays ?? 0,
    })),
  };
  const currentDependencies = await readTaskFormDependencies(
    manager,
    projectId,
    taskId,
    userId,
  );
  const requestedChecklistDependencies = dependencyInput.dependencies.map(
    (edge) => ({
      predecessor: requireFound(checklistIdByLocalId.get(edge.predecessor)),
      successor: requireFound(checklistIdByLocalId.get(edge.successor)),
      type: edge.type,
      lagDays: edge.lagDays,
    }),
  );
  const changeChecklist =
    editTaskDto.dependencies !== undefined &&
    !sameChecklistDependencies(
      currentDependencies.dependencies,
      requestedChecklistDependencies,
    );
  const changeTasks =
    editTaskDto.taskDependencies !== undefined &&
    !sameTaskDependencies(
      currentDependencies.taskDependencies,
      dependencyInput.taskDependencies,
    );
  if (changeChecklist) {
    for (const id of checklistIdByLocalId.values()) {
      const entry = requireFound(
        await manager.findOneBy(Checklist, { id, task: { id: taskId } }),
      );
      await removeWizardChecklistDependencies(
        manager,
        projectId,
        userId,
        entry.pkid,
        taskId,
      );
    }
    for (const edge of requestedChecklistDependencies)
      await assertScheduleEditable(
        manager,
        projectId,
        'checklist',
        edge.successor,
      );
  }
  if (changeTasks) {
    await removeWizardTaskDependencies(
      manager,
      projectId,
      taskId,
      userId,
      requireFound(await findTaskByPublicId(manager, projectId, taskId)).pkid,
    );
    if (dependencyInput.taskDependencies.length)
      await assertScheduleEditable(manager, projectId, 'task', taskId);
  }
  await linkSubmissionDependencies(
    manager,
    projectId,
    taskId,
    userId,
    {
      ...dependencyInput,
      dependencies: changeChecklist ? dependencyInput.dependencies : [],
      taskDependencies: changeTasks ? dependencyInput.taskDependencies : [],
    },
    checklistIdByLocalId,
  );
}
