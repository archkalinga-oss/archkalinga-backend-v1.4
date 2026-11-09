import type { Task } from '../../entities/task.entity.js';
import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectTaskType } from '../../../projects/entities/project-task-type.entity.js';
import { ProjectPriority } from '../../../projects/entities/project-priority.entity.js';
import { ProjectSeverity } from '../../../projects/entities/project-severity.entity.js';
import { ProjectLabel } from '../../../projects/entities/project-label.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import type { EditTaskDetailsDto } from '../../dtos/updates/edit-task-submission.dto.js';
import { validateTaskClassifications } from '../../helpers/creation/validate-task-classifications.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { validateAssignees } from '../../queries/shared/access.js';
import { taskUserReferences } from '../../queries/shared/task-user-references.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';

export async function saveTaskWizardDetails(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  input: EditTaskDetailsDto,
): Promise<void> {
  await validateTaskClassifications(
    manager,
    projectId,
    input,
    'INVALID_CLASSIFICATION',
  );
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  applyWizardTaskFields(task, input);
  await applyWizardClassifications(manager, projectId, task, input);
  if (input.reporteeMembershipId !== undefined) {
    const users = await resolveMemberships(manager, projectId, [
      input.reporteeMembershipId,
    ]);
    await validateAssignees(manager, projectId, users);
    task.reportee = requireFound(
      (await taskUserReferences(manager, users)).get(requireFound(users[0])),
    );
  }
  await manager.save(task);
  await saveWizardAssignees(manager, projectId, task, input);
  await saveWizardLabels(manager, projectId, task, input);
}

function applyWizardTaskFields(task: Task, input: EditTaskDetailsDto): void {
  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.rank !== undefined) task.rank = input.rank;
  if (input.durationDays !== undefined)
    task.durationDays = String(input.durationDays);
  if (input.earliestStartDate !== undefined)
    task.earliestStartDate = input.earliestStartDate;
  if (input.manualStartDate !== undefined)
    task.manualStartDate = input.manualStartDate;
  if (input.manualFinishDate !== undefined)
    task.manualFinishDate = input.manualFinishDate;
  if (
    task.manualStartDate &&
    task.manualFinishDate &&
    task.manualFinishDate < task.manualStartDate
  )
    throw new DomainError('INVALID_MANUAL_SCHEDULE', 400);
}

async function applyWizardClassifications(
  manager: EntityManager,
  projectId: string,
  task: Task,
  input: EditTaskDetailsDto,
): Promise<void> {
  if (input.taskTypeId !== undefined)
    task.taskType =
      input.taskTypeId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectTaskType, {
              id: input.taskTypeId,
              project: { id: projectId },
            }),
          );
  if (input.priorityId !== undefined)
    task.priority =
      input.priorityId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectPriority, {
              id: input.priorityId,
              project: { id: projectId },
            }),
          );
  if (input.severityId !== undefined)
    task.severity =
      input.severityId === null
        ? null
        : requireFound(
            await manager.findOneBy(ProjectSeverity, {
              id: input.severityId,
              project: { id: projectId },
            }),
          );
}

async function saveWizardAssignees(
  manager: EntityManager,
  projectId: string,
  task: Task,
  input: EditTaskDetailsDto,
): Promise<void> {
  const project = requireFound(task.project);
  if (input.assigneeMembershipIds !== undefined) {
    const users = await resolveMemberships(
      manager,
      projectId,
      input.assigneeMembershipIds,
    );
    await validateAssignees(manager, projectId, users);
    const references = await taskUserReferences(manager, users);
    await manager.delete(TaskAssignee, { task: { pkid: task.pkid } });
    for (const id of users)
      await manager.insert(TaskAssignee, {
        project: { pkid: project.pkid },
        task: { pkid: task.pkid },
        user: { pkid: requireFound(references.get(id)).pkid },
      });
  }
}

async function saveWizardLabels(
  manager: EntityManager,
  projectId: string,
  task: Task,
  input: EditTaskDetailsDto,
): Promise<void> {
  const project = requireFound(task.project);
  if (input.labelIds !== undefined) {
    if (new Set(input.labelIds).size !== input.labelIds.length)
      throw new DomainError('DUPLICATE_LABEL', 400);
    await manager.delete(TaskLabel, { task: { pkid: task.pkid } });
    for (const id of input.labelIds)
      await manager.insert(TaskLabel, {
        project: { pkid: project.pkid },
        task: { pkid: task.pkid },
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
}
