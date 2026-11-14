import { In, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import { requireTaskAccess } from '../../queries/shared/access.js';

export async function saveChecklistSchedulingInputs(
  manager: EntityManager,
  checklists: TaskSubmissionDto['checklists'],
  checklistIdByLocalId: ReadonlyMap<string, string>,
): Promise<void> {
  for (const entry of checklists) {
    await manager.update(
      Checklist,
      { id: requireFound(checklistIdByLocalId.get(entry.localId)) },
      {
        description: entry.description,
        durationDays: String(entry.durationDays ?? 1),
        earliestStartDate: entry.earliestStartDate,
        manualStartDate: entry.manualStartDate,
        manualFinishDate: entry.manualFinishDate,
      },
    );
  }
}

export async function linkSubmissionDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  dependencyInput: Pick<TaskSubmissionDto, 'dependencies' | 'taskDependencies'>,
  checklistIdByLocalId: Map<string, string>,
): Promise<void> {
  if (
    !dependencyInput.dependencies.length &&
    !dependencyInput.taskDependencies.length
  )
    return;
  for (const edge of dependencyInput.taskDependencies)
    await requireTaskAccess(
      manager,
      projectId,
      edge.predecessorTaskId,
      actorUserId,
    );
  const projectEntity = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const checklistItemIds = dependencyInput.dependencies.flatMap((edge) => [
    requireFound(checklistIdByLocalId.get(edge.predecessor)),
    requireFound(checklistIdByLocalId.get(edge.successor)),
  ]);
  const checklistEntities = checklistItemIds.length
    ? await manager.find(Checklist, {
        select: { id: true, pkid: true },
        where: {
          id: In([...new Set(checklistItemIds)]),
          project: { pkid: projectEntity.pkid },
        },
      })
    : [];
  const checklistEntityById = new Map(
    checklistEntities.map((entry) => [entry.id, entry]),
  );
  const predecessorTaskIds = dependencyInput.taskDependencies.map(
    (edge) => edge.predecessorTaskId,
  );
  const taskEntities = predecessorTaskIds.length
    ? await manager.find(Task, {
        select: { id: true, pkid: true },
        where: {
          id: In([...new Set([...predecessorTaskIds, taskId])]),
          project: { pkid: projectEntity.pkid },
        },
      })
    : [];
  const taskEntityById = new Map(taskEntities.map((task) => [task.id, task]));
  for (const edge of dependencyInput.dependencies) {
    const predecessorId = requireFound(
      checklistIdByLocalId.get(edge.predecessor),
    );
    const predecessor = requireFound(checklistEntityById.get(predecessorId));
    const successorId = requireFound(checklistIdByLocalId.get(edge.successor));
    const successor = requireFound(checklistEntityById.get(successorId));
    await manager.insert(ChecklistDependency, {
      project: { pkid: projectEntity.pkid },
      predecessor: { pkid: predecessor.pkid },
      successor: { pkid: successor.pkid },
      type: edge.type,
      lagDays: String(edge.lagDays),
    });
  }
  for (const edge of dependencyInput.taskDependencies)
    await manager.insert(TaskDependency, {
      project: { pkid: projectEntity.pkid },
      predecessor: {
        pkid: requireFound(taskEntityById.get(edge.predecessorTaskId)).pkid,
      },
      successor: { pkid: requireFound(taskEntityById.get(taskId)).pkid },
      type: edge.type,
      lagDays: String(edge.lagDays),
    });
}
