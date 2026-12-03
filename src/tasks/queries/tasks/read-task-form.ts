import { Task } from '../../entities/task.entity.js';
import { In, IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { requireManager, requireTaskAccess } from '../shared/access.js';
import { readTaskFormDependencies } from './read-task-form-dependencies.js';
import { readTask } from './read-tasks.js';

export async function readTaskForm(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
) {
  requireManager(await requireTaskAccess(manager, projectId, taskId, userId));
  const taskDetails = await readTask(manager, projectId, taskId, userId);
  const assignmentEntities = await manager.find(TaskAssignee, {
    where: { task: { id: taskId }, status: In(['PENDING', 'ACCEPTED']) },
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
    order: { id: 'ASC' },
  });
  const documentEntities = await manager.find(TaskDocument, {
    where: {
      project: { id: projectId },
      task: { id: taskId },
      deletedAt: IsNull(),
    },
    relations: { checklistEntry: true, currentRevision: true },
    select: {
      checklistEntry: { id: true, pkid: true },
      currentRevision: { id: true, pkid: true, name: true, description: true },
    },
    order: { createdAt: 'ASC', id: 'ASC' },
  });
  const definitions = (checklistId?: string) =>
    documentEntities
      .filter((document) =>
        checklistId
          ? document.kind === 'DELIVERABLE' &&
            document.checklistEntry?.id === checklistId
          : document.kind === 'STARTER',
      )
      .map((document) => ({
        id: document.id,
        expectedRevision: document.revision,
        name: requireFound(document.currentRevision).name,
        description: requireFound(document.currentRevision).description,
      }));
  const source = await manager.findOne(Checklist, {
    where: {
      project: { id: projectId },
      linkedChildTask: { id: taskId },
      deletedAt: IsNull(),
    },
    relations: { task: true },
    select: {
      id: true,
      pkid: true,
      revision: true,
      task: { id: true, pkid: true },
    },
  });
  if (source)
    await requireTaskAccess(
      manager,
      projectId,
      requireFound(source.task).id,
      userId,
    );
  const link = requireFound(
    await manager.findOne(Task, {
      where: { id: taskId, project: { id: projectId } },
      relations: { relatedChangeRequest: true },
      select: {
        pkid: true,
        id: true,
        requiredForResolution: true,
        relatedChangeRequest: { pkid: true, id: true },
      },
    }),
  );
  return {
    relatedChangeRequestId: link.relatedChangeRequest?.id ?? null,
    requiredForResolution: link.requiredForResolution,
    taskId,
    expectedRevision: taskDetails.revision,
    ...(source
      ? {
          branchFrom: {
            checklistItemId: source.id,
            expectedRevision: source.revision,
          },
        }
      : {}),
    task: {
      title: taskDetails.title,
      description: taskDetails.description,
      parentTaskId: taskDetails.parentTaskId,
      rank: taskDetails.rank,
      assigneeUserIds: assignmentEntities.map(
        (row) => requireFound(row.user).id,
      ),
      reporteeMembershipId: requireFound(taskDetails.reporteeMembershipId),
      taskTypeId: taskDetails.taskTypeId,
      priorityId: taskDetails.priorityId,
      severityId: taskDetails.severityId,
      labelIds: taskDetails.labelIds,
      ...taskFormSchedule(taskDetails),
    },
    checklists: taskDetails.checklist.map((entry) => ({
      id: entry.id,
      expectedRevision: entry.revision,
      localId: entry.id,
      title: entry.title,
      description: entry.description,
      ...taskFormSchedule(entry),
      deliverables: definitions(entry.id),
    })),
    starterDocuments: definitions(),
    ...(await readTaskFormDependencies(manager, projectId, taskId, userId)),
  };
}

export function taskFormSchedule(row: {
  durationDays: string | null;
  earliestStartDate: string | null;
  manualStartDate: string | null;
  manualFinishDate: string | null;
}) {
  return {
    ...(row.durationDays === null
      ? {}
      : { durationDays: Number(row.durationDays) }),
    earliestStartDate: row.earliestStartDate,
    manualStartDate: row.manualStartDate,
    manualFinishDate: row.manualFinishDate,
  };
}
