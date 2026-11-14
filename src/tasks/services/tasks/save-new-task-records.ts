import { EntityManager, In } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import type { ICreatedChecklistIdentity } from '../../interfaces/created-checklist-identity.interface.js';
import type { ICreatedTaskRecords } from '../../interfaces/created-task-records.interface.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';
import { ITaskWriteCommand } from '../../interfaces/task-write-command.interface.js';
import { insertTaskEntity } from './insert-task-entity.js';
import { saveAssignmentRequests } from './save-assignment-requests.js';

export async function saveNewTaskRecords(
  manager: EntityManager,
  command: ITaskWriteCommand,
): Promise<ICreatedTaskRecords> {
  const taskEntity = await insertTaskEntity(
    manager,
    command.projectId,
    command.actorUserId,
    command.input,
  );

  await saveAssignmentRequests(
    manager,
    command.projectId,
    taskEntity.id,
    command.actorUserId,
    command.assigneeUserIds,
  );

  const checklistEntries = await createChecklist(
    manager,
    taskEntity,
    command.input,
  );

  await createDependencies(manager, taskEntity, command.input);

  return { task: taskEntity, checklistEntries };
}

async function createChecklist(
  manager: EntityManager,
  taskEntity: Task,
  persistenceInput: ITaskPersistenceInput,
): Promise<ICreatedChecklistIdentity[]> {
  const projectEntity = requireFound(taskEntity.project);

  const todoStatusEntity = requireFound(
    await manager.findOneBy(ProjectStatus, {
      project: { id: projectEntity.id },
      canonical: true,
      stage: 'TODO',
    }),
  );

  const checklist = persistenceInput.checklist;

  const ranks = checklist.map((entry, index) => entry.orderIndex ?? index);

  if (new Set(ranks).size !== ranks.length) {
    throw new DomainError('DUPLICATE_CHECKLIST_ORDER');
  }

  const created: ICreatedChecklistIdentity[] = [];
  for (const [index, entry] of checklist.entries()) {
    const insertResult = await manager.insert(Checklist, {
      project: { pkid: projectEntity.pkid },
      task: { pkid: taskEntity.pkid },
      title: entry.title,
      description: entry.description,
      rank: entry.orderIndex ?? index,
      status: { pkid: todoStatusEntity.pkid },
      effectiveStage: 'TODO',
    });
    const checklistId: unknown = insertResult.generatedMaps[0]?.id;
    if (typeof checklistId !== 'string')
      throw new Error('Checklist insert did not return its UUID');
    created.push({ id: checklistId });
  }
  return created;
}

async function createDependencies(
  manager: EntityManager,
  taskEntity: Task,
  persistenceInput: ITaskPersistenceInput,
): Promise<void> {
  const projectEntity = requireFound(taskEntity.project);

  const dependencies = persistenceInput.dependencies;

  const predecessorIds = dependencies.map((edge) => edge.predecessorTaskId);

  const predecessorEntities = predecessorIds.length
    ? await manager.find(Task, {
        select: { id: true, pkid: true },
        where: {
          id: In(predecessorIds),
          project: { pkid: projectEntity.pkid },
        },
      })
    : [];

  const predecessorEntityById = new Map(
    predecessorEntities.map((predecessor) => [predecessor.id, predecessor]),
  );

  for (const edge of dependencies) {
    const predecessor = requireFound(
      predecessorEntityById.get(edge.predecessorTaskId),
    );

    await manager.insert(TaskDependency, {
      project: { pkid: projectEntity.pkid },
      predecessor: { pkid: predecessor.pkid },
      successor: { pkid: taskEntity.pkid },
      type: edge.type,
      lagDays: String(edge.lagDays),
    });
  }
}
