import { requireFound } from '../../../common/errors/domain-error.js';
import type { Task } from '../../entities/task.entity.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicTaskFields(taskEntity: Task) {
  return {
    id: taskEntity.id,
    title: taskEntity.title,
    description: taskEntity.description,
    rank: taskEntity.rank,
    deletedAt: taskEntity.deletedAt,
    durationDays: taskEntity.durationDays,
    earliestStartDate: taskEntity.earliestStartDate,
    manualStartDate: taskEntity.manualStartDate,
    manualFinishDate: taskEntity.manualFinishDate,
    revision: taskEntity.revision,
    updatedAt: taskEntity.updatedAt,
    createdAt: taskEntity.createdAt,
    projectId: requireFound(taskEntity.project).id,
    reporteeUserId: requireFound(taskEntity.reportee).id,
    createdByUserId: requireFound(taskEntity.createdBy).id,
    parentTaskId: taskEntity.parentTask?.id ?? null,
    taskTypeId: taskEntity.taskType?.id ?? null,
    priorityId: taskEntity.priority?.id ?? null,
    severityId: taskEntity.severity?.id ?? null,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const taskResponseRelations = {
  relations: {
    project: true,
    reportee: true,
    createdBy: true,
    parentTask: true,
    taskType: true,
    priority: true,
    severity: true,
  },
  select: {
    project: { id: true, pkid: true },
    reportee: { id: true, pkid: true },
    createdBy: { id: true, pkid: true },
    parentTask: { id: true, pkid: true },
    taskType: { id: true, pkid: true },
    priority: { id: true, pkid: true },
    severity: { id: true, pkid: true },
  },
} as const;
