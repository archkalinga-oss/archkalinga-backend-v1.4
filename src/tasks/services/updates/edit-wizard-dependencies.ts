import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';
import type { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { readTaskFormDependencies } from '../../queries/creation/read-task-form-dependencies.js';
import { assertScheduleEditable } from '../../queries/scheduling/schedule-access.js';
import { linkSubmissionDependencies } from '../creation/task-submission-records.js';
import {
  removeWizardChecklistDependencies,
  removeWizardTaskDependencies,
} from './remove-wizard-dependencies.js';

const sorted = (values: readonly unknown[]) =>
  JSON.stringify(values.map((value) => JSON.stringify(value)).sort());

export async function editWizardDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  patch: EditTaskSubmissionDto,
  input: TaskSubmissionDto,
  localIds: Map<string, string>,
): Promise<void> {
  if (patch.dependencies === undefined && patch.taskDependencies === undefined)
    return;
  const current = await readTaskFormDependencies(
    manager,
    projectId,
    taskId,
    userId,
  );
  const requested = input.dependencies.map((edge) => ({
    predecessor: requireFound(localIds.get(edge.predecessor)),
    successor: requireFound(localIds.get(edge.successor)),
    type: edge.type,
    lagDays: edge.lagDays,
  }));
  const changeChecklist =
    patch.dependencies !== undefined &&
    sorted(current.dependencies) !== sorted(requested);
  const changeTasks =
    patch.taskDependencies !== undefined &&
    sorted(current.taskDependencies) !== sorted(input.taskDependencies);
  if (changeChecklist) {
    for (const id of localIds.values()) {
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
    for (const edge of requested)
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
    if (input.taskDependencies.length)
      await assertScheduleEditable(manager, projectId, 'task', taskId);
  }
  await linkSubmissionDependencies(
    manager,
    projectId,
    taskId,
    userId,
    {
      ...input,
      dependencies: changeChecklist ? input.dependencies : [],
      taskDependencies: changeTasks ? input.taskDependencies : [],
    },
    localIds,
  );
}
