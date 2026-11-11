import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { scheduleFieldsChanged } from '../../rules/schedule-fields-changed.js';
import { assertScheduleEditable } from '../../queries/scheduling/schedule-access.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { queryRows } from '../../../database/query.js';
import type { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';
import type { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import type { UploadedTaskFile } from '../../interfaces/uploaded-task-file.js';
import { Checklist } from '../../entities/checklist.entity.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { saveTaskWizardDetails } from '../creation/save-task-wizard-details.js';
import { editWizardDependencies } from './edit-wizard-dependencies.js';
import { moveTask } from '../structure/change-task-structure.js';
import { editWizardChecklists } from './edit-wizard-checklists.js';
import { editWizardDocuments } from './edit-wizard-documents.js';

export async function editTaskSubmission(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  patch: EditTaskSubmissionDto,
  normalized: TaskSubmissionDto,
  uploads: UploadedTaskFile[],
): Promise<void> {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, patch.expectedRevision);
  if (patch.branchFrom) {
    const source = await manager.findOneBy(Checklist, {
      id: patch.branchFrom.checklistItemId,
      project: { id: projectId },
      linkedChildTask: { id: taskId },
    });
    if (!source || source.deletedAt)
      throw new DomainError('BRANCH_SOURCE_IMMUTABLE', 409);
    assertRevision(source.revision, patch.branchFrom.expectedRevision);
  }
  if (
    patch.checklists?.length === 0 &&
    (
      await queryRows(
        manager,
        'select id from checklists_uuid_rows where linked_child_task_id=$1',
        [taskId],
      )
    ).length
  )
    throw new DomainError('BRANCH_CHECKLIST_REQUIRED', 400);
  if (
    patch.task?.parentTaskId !== undefined &&
    patch.task.parentTaskId !== access.task.parent_task_id
  )
    await moveTask(manager, projectId, taskId, userId, {
      expectedRevision: access.task.revision,
      parentTaskId: patch.task.parentTaskId,
      rank: patch.task.rank ?? access.task.rank,
    });
  if (
    patch.task &&
    scheduleFieldsChanged(
      requireFound(await findTaskByPublicId(manager, projectId, taskId)),
      patch.task,
    )
  )
    await assertScheduleEditable(manager, projectId, 'task', taskId);
  if (patch.task)
    await saveTaskWizardDetails(
      manager,
      projectId,
      taskId,
      {
        ...patch.task,
        reporteeMembershipId: undefined,
      },
      userId,
    );
  const localIds =
    patch.checklists === undefined
      ? new Map(
          (await manager.find(Checklist, { where: { task: { id: taskId } } }))
            .filter((row) => !row.deletedAt)
            .map((row) => [row.id, row.id]),
        )
      : await editWizardChecklists(
          manager,
          projectId,
          taskId,
          userId,
          patch.checklists,
          uploads,
        );
  await editWizardDependencies(
    manager,
    projectId,
    taskId,
    userId,
    patch,
    normalized,
    localIds,
  );
  if (patch.starterDocuments !== undefined)
    await editWizardDocuments(
      manager,
      projectId,
      taskId,
      userId,
      patch.starterDocuments,
      uploads,
    );
  await manager.query(
    'update tasks set revision=$2,updated_at=now() where id=$1',
    [taskId, access.task.revision + 1],
  );
}
