import { assertRevision } from '../../common/concurrency/assert-revision.js';
import {
  documentRevisionQuery,
  revisionResponse,
} from '../queries/document-revisions.js';
import { taskDocumentRead } from '../queries/relation-reads.js';
import type { EntityManager } from 'typeorm';
import { TaskDocument } from '../entities/task-document.entity.js';
import { TaskDocumentRevision } from '../entities/task-document-revision.entity.js';
import { Checklist } from '../../tasks/entities/checklist.entity.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import {
  documentAccess,
  documentResponse,
  requireExecutableDocument,
} from '../queries/document-access.js';
import {
  requireManager,
  requireTaskAccess,
} from '../../tasks/queries/shared/access.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';

import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import type {
  DefineDocumentDto,
  ReviseDocumentDto,
} from '../dtos/document.dto.js';

export async function defineDocument(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: Omit<DefineDocumentDto, 'idempotencyKey'>,
) {
  requireManager(await requireTaskAccess(manager, projectId, taskId, userId));
  if ((input.kind === 'DELIVERABLE') !== Boolean(input.checklistItemId))
    throw new DomainError('INVALID_DOCUMENT_OWNER', 400);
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
        await manager.findOneBy(Checklist, {
          id: input.checklistItemId,
          project: { pkid: project.pkid },
          task: { pkid: task.pkid },
        }),
      )
    : null;
  await requireExecutableDocument(manager, {
    project,
    task,
    checklistEntry: entry,
  });
  const document = await manager.save(
    TaskDocument,
    manager.create(TaskDocument, {
      project: { pkid: project.pkid },
      task: { pkid: task.pkid },
      kind: input.kind,
      checklistEntry: entry ? { pkid: entry.pkid } : null,
      createdBy: { pkid: user.pkid },
    }),
  );
  const revision = await manager.save(
    TaskDocumentRevision,
    manager.create(TaskDocumentRevision, {
      project: { pkid: project.pkid },
      document: { pkid: document.pkid },
      revisionNumber: 1,
      name: input.name,
      description: input.description,
      author: { pkid: user.pkid },
    }),
  );
  await manager.update(
    TaskDocument,
    { id: document.id },
    { currentRevision: { pkid: revision.pkid } },
  );
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    taskId,
    resourceType: 'DOCUMENT',
    resourceId: document.id,
    eventType: 'DOCUMENT_DEFINED',
    metadata: { revisionId: revision.id },
  });
  return documentResponse(
    await manager.findOneOrFail(TaskDocument, {
      ...taskDocumentRead,
      where: { id: document.id },
    }),
  );
}

export async function reviseDocument(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
  input: ReviseDocumentDto,
) {
  const access = await documentAccess(manager, projectId, id, userId);
  requireManager(access);
  assertRevision(access.document.revision, input.expectedRevision);
  await requireExecutableDocument(manager, access.document);
  if (input.name === undefined && input.description === undefined)
    throw new DomainError('DOCUMENT_CHANGE_REQUIRED', 400);
  const previous = requireFound(
    await documentRevisionQuery(manager)
      .where('revision.id=:id', {
        id: requireFound(access.document.currentRevision).id,
      })
      .getOne(),
  );
  const project = await resolveProject(manager, projectId);
  const user = await resolveUser(manager, userId);
  const revision = await manager.save(
    TaskDocumentRevision,
    manager.create(TaskDocumentRevision, {
      project: { pkid: project.pkid },
      document: { pkid: access.document.pkid },
      revisionNumber: access.document.revision + 1,
      name: input.name ?? previous.name,
      description: input.description ?? previous.description,
      author: { pkid: user.pkid },
    }),
  );
  await manager.update(
    TaskDocument,
    { id },
    {
      currentRevision: { pkid: revision.pkid },
      revision: access.document.revision + 1,
      updatedAt: new Date(),
    },
  );
  await recordActivityAndQueueDelivery(manager, {
    actorUserId: userId,
    projectId,
    taskId: requireFound(access.document.task).id,
    resourceType: 'DOCUMENT',
    resourceId: id,
    eventType: 'DOCUMENT_REVISED',
    metadata: { revisionId: revision.id },
  });
  return documentRevisionQuery(manager)
    .where('revision.id=:id', { id: revision.id })
    .getOneOrFail()
    .then(revisionResponse);
}

export async function deleteDocument(
  manager: EntityManager,
  projectId: string,
  id: string,
  userId: string,
  expectedRevision: number,
) {
  const access = await documentAccess(manager, projectId, id, userId);
  requireManager(access);
  assertRevision(access.document.revision, expectedRevision);
  await requireExecutableDocument(manager, access.document);
  await manager.update(
    TaskDocument,
    { id },
    {
      deletedAt: new Date(),
      revision: access.document.revision + 1,
      updatedAt: new Date(),
    },
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: requireFound(access.document.task).id,
    resourceType: 'DOCUMENT',
    resourceId: id,
    eventType: 'DOCUMENT_TOMBSTONED',
  });
  return { id, revision: access.document.revision + 1, unavailable: true };
}
