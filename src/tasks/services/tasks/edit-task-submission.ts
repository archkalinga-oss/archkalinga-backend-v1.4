import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import { assertScheduleEditable } from '../../queries/scheduling/schedule-access.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { scheduleFieldsChanged } from '../../rules/scheduling/schedule-fields-changed.js';
import { saveTaskDefinitionFields } from '../shared/save-task-definition-fields.js';
import { saveTaskLabels } from '../shared/save-task-labels.js';
import { editWizardChecklists } from './edit-wizard-checklists.js';
import { editWizardDependencies } from './edit-wizard-dependencies.js';
import { replaceStarterDocuments } from './edit-wizard-documents.js';
import { saveAssignmentRequests } from './save-assignment-requests.js';

export async function editTaskSubmission(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  editTaskDto: EditTaskSubmissionDto,
  stagedFiles: IStagedTaskFile[],
): Promise<void> {
  const taskAccess = await requireTaskAccess(
    manager,
    projectId,
    taskId,
    actorUserId,
  );
  requireManager(taskAccess);
  assertRevision(taskAccess.task.revision, editTaskDto.expectedRevision);
  const linked = requireFound(
    await manager.findOne(Task, {
      where: { id: taskId, project: { id: projectId } },
      relations: { relatedChangeRequest: true },
      select: {
        id: true,
        pkid: true,
        requiredForResolution: true,
        relatedChangeRequest: { id: true, pkid: true },
      },
    }),
  );
  if (
    (editTaskDto.relatedChangeRequestId !== undefined &&
      editTaskDto.relatedChangeRequestId !==
        (linked.relatedChangeRequest?.id ?? null)) ||
    (editTaskDto.requiredForResolution !== undefined &&
      editTaskDto.requiredForResolution !== linked.requiredForResolution)
  )
    throw new DomainError('REQUEST_TASK_LINK_IMMUTABLE');

  if (editTaskDto.branchFrom) {
    const source = await manager.findOneBy(Checklist, {
      id: editTaskDto.branchFrom.checklistItemId,
      project: { id: projectId },
      linkedChildTask: { id: taskId },
    });
    if (!source || source.deletedAt)
      throw new DomainError('BRANCH_SOURCE_IMMUTABLE', 409);
    assertRevision(source.revision, editTaskDto.branchFrom.expectedRevision);
  }
  if (
    editTaskDto.checklists?.length === 0 &&
    (await manager.exists(Checklist, {
      where: { linkedChildTask: { id: taskId } },
    }))
  )
    throw new DomainError('BRANCH_CHECKLIST_REQUIRED', 400);
  if (
    editTaskDto.task &&
    scheduleFieldsChanged(
      requireFound(await findTaskByPublicId(manager, projectId, taskId)),
      editTaskDto.task,
    )
  )
    await assertScheduleEditable(manager, projectId, 'task', taskId);
  if (editTaskDto.task)
    await saveTaskDefinitionFields(
      manager,
      projectId,
      taskId,
      editTaskDto.task,
    );
  if (
    editTaskDto.task?.assigneeUserIds !== undefined ||
    editTaskDto.task?.assigneeMembershipIds !== undefined
  )
    await saveAssignmentRequests(
      manager,
      projectId,
      taskId,
      actorUserId,
      await resolveTaskAssignees(manager, projectId, editTaskDto.task),
    );
  if (editTaskDto.task)
    await saveTaskLabels(manager, projectId, taskId, editTaskDto.task.labelIds);
  const checklistIdByLocalId =
    editTaskDto.checklists === undefined
      ? new Map(
          (await manager.find(Checklist, { where: { task: { id: taskId } } }))
            .filter((row) => !row.deletedAt)
            .map((row) => [row.id, row.id]),
        )
      : await editWizardChecklists(
          manager,
          projectId,
          taskId,
          actorUserId,
          editTaskDto.checklists,
          stagedFiles,
        );
  await editWizardDependencies(
    manager,
    projectId,
    taskId,
    actorUserId,
    editTaskDto,
    checklistIdByLocalId,
  );
  if (editTaskDto.starterDocuments !== undefined)
    await replaceStarterDocuments(
      manager,
      projectId,
      taskId,
      actorUserId,
      editTaskDto.starterDocuments,
      stagedFiles,
    );
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({
      revision: taskAccess.task.revision + 1,
      updatedAt: () => 'CURRENT_TIMESTAMP',
    })
    .where({ id: taskId })
    .execute();
}
