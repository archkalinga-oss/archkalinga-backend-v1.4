import { lockIdentity } from '../../database/locks.js';
import { taskDocumentRead } from './relation-reads.js';
import { resolveProject } from '../../projects/queries/resolve-project.js';
import type { EntityManager } from 'typeorm';
import { TaskDocument } from '../entities/task-document.entity.js';
import { Checklist } from '../../tasks/entities/checklist.entity.js';
import { Task } from '../../tasks/entities/task.entity.js';
import { requireTaskAccess } from '../../tasks/queries/shared/access.js';
import { loadProjectProgress } from '../../tasks/queries/tasks/calculate-project-progress.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';

export async function documentAccess(
  manager: EntityManager,
  projectId: string,
  documentId: string,
  userId: string,
  allowDeleted = false,
) {
  const document = requireFound(
    await manager.findOne(TaskDocument, {
      ...taskDocumentRead,
      where: { id: documentId, project: { id: projectId } },
    }),
  );
  const access = await requireTaskAccess(
    manager,
    projectId,
    requireFound(document.task).id,
    userId,
  );
  if (document.deletedAt && !allowDeleted)
    throw new DomainError('DOCUMENT_UNAVAILABLE', 410);
  return { ...access, document };
}

export async function requireExecutableDocument(
  manager: EntityManager,
  document: Pick<TaskDocument, 'project' | 'task' | 'checklistEntry'>,
): Promise<void> {
  const progress = await loadProjectProgress(
    manager,
    requireFound(document.project).id,
  );
  const project = await resolveProject(
    manager,
    requireFound(document.project).id,
  );
  let taskId: string | null = requireFound(document.task).id;
  while (taskId) {
    if (progress.tasks.get(taskId)?.stage === 'DONE')
      throw new DomainError('REOPEN_BEFORE_STRUCTURE_CHANGE');
    const task: Task = requireFound(
      await manager
        .createQueryBuilder(Task, 'task')
        .leftJoin('task.parentTask', 'parentTask')
        .addSelect(['parentTask.id', 'parentTask.pkid'])
        .where('task.id=:taskId and task.project_pkid=:projectPkid', {
          taskId,
          projectPkid: project.pkid,
        })
        .getOne(),
    );
    taskId = task.parentTask?.id ?? null;
  }
  if (document.checklistEntry?.id) {
    const entry = requireFound(
      await manager.findOne(Checklist, {
        relations: { linkedChildTask: true },
        select: {
          pkid: true,
          id: true,
          deletedAt: true,
          effectiveStage: true,
          linkedChildTask: { id: true },
        },
        where: {
          id: document.checklistEntry?.id,
          project: { pkid: project.pkid },
          task: { id: requireFound(document.task).id },
        },
      }),
    );
    if (
      entry.deletedAt ||
      (entry.linkedChildTask?.id ?? null) ||
      entry.effectiveStage === 'DONE'
    )
      throw new DomainError('DOCUMENT_WORK_NOT_EXECUTABLE');
  }
}

export function documentResponse(document: TaskDocument) {
  return {
    id: document.id,
    projectId: requireFound(document.project).id,
    taskId: requireFound(document.task).id,
    checklistItemId: document.checklistEntry?.id ?? null,
    kind: document.kind,
    createdByUserId: requireFound(document.createdBy).id,
    currentRevisionId: document.currentRevision?.id ?? null,
    sourceDocumentId: document.sourceDocument?.id ?? null,
    deletedAt: document.deletedAt,
    revision: document.revision,
    updatedAt: document.updatedAt,
    createdAt: document.createdAt,
  };
}

export async function lockDocumentActor(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  await lockIdentity(manager, userId);
}
