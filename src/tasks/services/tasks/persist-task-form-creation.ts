import { linkResolutionTask } from '../../../change-requests/services/link-resolution-task.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import { mapCreatedChecklistIds } from '../../helpers/tasks/map-created-checklist-ids.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import { saveTaskDefinitionFields } from '../shared/save-task-definition-fields.js';
import { saveTaskLabels } from '../shared/save-task-labels.js';
import { createChecklistBranch } from './checklist-branch-records.js';
import { createOrdinarySubmissionTask } from './ordinary-task-records.js';
import { createSubmissionDocuments } from './task-submission-documents.js';
import {
  linkSubmissionDependencies,
  saveChecklistSchedulingInputs,
} from './task-submission-records.js';

import type { EntityManager } from 'typeorm';
import type { ITaskPersistenceChanges } from '../../interfaces/task-persistence-changes.interface.js';

export async function persistTaskFormCreation(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  createTaskDto: TaskSubmissionDto,
  stagedFiles: IStagedTaskFile[],
): Promise<ITaskPersistenceChanges> {
  const { taskId, activities, checklistEntries } = createTaskDto.branchFrom
    ? await createBranchFromSubmission(
        manager,
        projectId,
        actorUserId,
        createTaskDto,
      )
    : await createOrdinarySubmissionTask(
        manager,
        projectId,
        actorUserId,
        createTaskDto,
      );
  await linkResolutionTask(
    manager,
    projectId,
    taskId,
    actorUserId,
    createTaskDto,
  );
  await saveTaskDefinitionFields(
    manager,
    projectId,
    taskId,
    createTaskDto.task,
  );
  await saveTaskLabels(manager, projectId, taskId, createTaskDto.task.labelIds);
  const checklistIdByLocalId = mapCreatedChecklistIds(
    createTaskDto.checklists,
    checklistEntries,
  );
  await saveChecklistSchedulingInputs(
    manager,
    createTaskDto.checklists,
    checklistIdByLocalId,
  );
  await linkSubmissionDependencies(
    manager,
    projectId,
    taskId,
    actorUserId,
    createTaskDto,
    checklistIdByLocalId,
  );

  await createSubmissionDocuments(
    manager,
    projectId,
    taskId,
    actorUserId,
    createTaskDto,
    checklistIdByLocalId,
    stagedFiles,
  );
  return { taskId, checklistCount: checklistEntries.length, activities };
}

function createBranchFromSubmission(
  manager: EntityManager,
  projectId: string,
  actorUserId: string,
  createTaskDto: TaskSubmissionDto,
) {
  const source = requireFound(createTaskDto.branchFrom);
  return createChecklistBranch(
    manager,
    projectId,
    source.checklistItemId,
    actorUserId,
    {
      expectedRevision: source.expectedRevision,
      idempotencyKey: createTaskDto.idempotencyKey,
      title: createTaskDto.task.title,
      assigneeMembershipIds: createTaskDto.task.assigneeMembershipIds,
      assigneeUserIds: createTaskDto.task.assigneeUserIds,
      checklist: createTaskDto.checklists.map((entry) => ({
        title: entry.title,
      })),
    },
  );
}
