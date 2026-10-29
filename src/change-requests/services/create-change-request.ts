import { taskDocumentRead } from '../../documents/queries/relation-reads.js';
import { changeRequestRead } from '../queries/relation-reads.js';
import { IsNull, type EntityManager } from 'typeorm';
import { Task } from '../../tasks/entities/task.entity.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { ChangeRequest } from '../entities/change-request.entity.js';
import { ChangeRequestDocument } from '../entities/change-request-document.entity.js';
import { TaskDocument } from '../../documents/entities/task-document.entity.js';
import { ChecklistEntry } from '../../checklists/entities/checklist-entry.entity.js';
import { requireTaskAccess } from '../../tasks/queries/access.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../request-retries/saved-request-results.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { getChangeRequestAccess, requestResponse } from '../queries/access.js';
import type { CreateChangeRequestDto } from '../dtos/change-request.dto.js';

export async function createChangeRequest(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: CreateChangeRequestDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'CREATE_CHANGE_REQUEST',
    scope: 'TASK' as const,
    taskId,
    idempotencyKey: input.idempotencyKey,
  };
  const previous = await findSavedRequestResult(manager, scope, input);
  if (previous !== undefined) {
    if (
      typeof previous !== 'object' ||
      previous === null ||
      !('requestId' in previous) ||
      typeof previous.requestId !== 'string'
    )
      throw new Error('INVALID_SAVED_REQUEST_RESULT');
    await getChangeRequestAccess(
      manager,
      projectId,
      previous.requestId,
      userId,
    );
    return previous;
  }
  if (!access.isAssignee && !access.isReportee)
    throw new DomainError('TASK_PARTICIPANT_REQUIRED', 403);
  const project = await resolveProject(manager, projectId);
  const user = await resolveUser(manager, userId);
  const task = requireFound(
    await manager
      .createQueryBuilder(Task, 'task')
      .where('task.id=:taskId and task.project_pkid=:projectPkid', {
        taskId,
        projectPkid: project.pkid,
      })
      .getOne(),
  );
  const entry = input.checklistItemId
    ? requireFound(
        await manager.findOneBy(ChecklistEntry, {
          id: input.checklistItemId,
          task: { pkid: task.pkid },
          project: { pkid: project.pkid },
          deletedAt: IsNull(),
        }),
      )
    : null;
  if (new Set(input.documentIds).size !== input.documentIds.length)
    throw new DomainError('DUPLICATE_AFFECTED_DOCUMENT', 400);
  const documents: TaskDocument[] = [];
  for (const id of input.documentIds)
    documents.push(
      requireFound(
        await manager.findOne(TaskDocument, {
          ...taskDocumentRead,
          where: {
            id,
            project: { pkid: project.pkid },
            task: { pkid: task.pkid },
            deletedAt: IsNull(),
          },
        }),
      ),
    );
  const request = await manager.save(
    ChangeRequest,
    manager.create(ChangeRequest, {
      project: { pkid: project.pkid },
      task: { pkid: task.pkid },
      createdBy: { pkid: user.pkid },
      title: input.title,
      reason: input.reason,
      impactType: input.impactType,
      priority: input.priority,
      proposedChanges: input.proposedChanges,
      checklistEntry: entry ? { pkid: entry.pkid } : null,
      costImpact: input.costImpact === null ? null : String(input.costImpact),
      timeImpactDays:
        input.timeImpactDays === null ? null : String(input.timeImpactDays),
    }),
  );
  for (const document of documents)
    await manager.insert(ChangeRequestDocument, {
      project: { pkid: project.pkid },
      changeRequest: { pkid: request.pkid },
      document: { pkid: document.pkid },
    });
  const current = await manager.findOneOrFail(ChangeRequest, {
    ...changeRequestRead,
    where: { id: request.id },
  });
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    workspaceId: access.project.workspaceId,
    projectId,
    taskId,
    eventType: 'CHANGE_REQUEST_CREATED',
    resourceType: 'CHANGE_REQUEST',
    resourceId: request.id,
    after: requestResponse(current),
  });
  const result = { requestId: request.id, revision: request.revision };
  await saveRequestResult(manager, scope, input, result);
  return result;
}
