import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { In, IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskDocument } from '../../../documents/entities/task-document.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { requireManager, requireTaskAccess } from '../shared/access.js';
import { readTask } from '../tasks/read-tasks.js';
import { readTaskFormDependencies } from './read-task-form-dependencies.js';

export async function readTaskForm(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
) {
  requireManager(await requireTaskAccess(manager, projectId, taskId, userId));
  const current = await readTask(manager, projectId, taskId, userId);
  const selections = await manager.find(TaskAssignee, {
    where: { task: { id: taskId }, status: In(['PENDING', 'ACCEPTED']) },
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
    order: { id: 'ASC' },
  });
  const documents = await manager.find(TaskDocument, {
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
    documents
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
  return {
    taskId,
    expectedRevision: current.revision,
    ...(source
      ? {
          branchFrom: {
            checklistItemId: source.id,
            expectedRevision: source.revision,
          },
        }
      : {}),
    task: {
      title: current.title,
      description: current.description,
      parentTaskId: current.parentTaskId,
      rank: current.rank,
      assigneeUserIds: selections.map((row) => requireFound(row.user).id),
      reporteeMembershipId: requireFound(current.reporteeMembershipId),
      taskTypeId: current.taskTypeId,
      priorityId: current.priorityId,
      severityId: current.severityId,
      labelIds: current.labelIds,
      ...taskFormSchedule(current),
    },
    checklists: current.checklist.map((entry) => ({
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
