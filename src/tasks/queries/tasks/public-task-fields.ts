import type { Task } from '../../entities/task.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicTaskFields(row: Task) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    rank: row.rank,
    deletedAt: row.deletedAt,
    durationDays: row.durationDays,
    earliestStartDate: row.earliestStartDate,
    manualStartDate: row.manualStartDate,
    manualFinishDate: row.manualFinishDate,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    reporteeUserId: requireFound(row.reportee).id,
    createdByUserId: requireFound(row.createdBy).id,
    parentTaskId: row.parentTask?.id ?? null,
    taskTypeId: row.taskType?.id ?? null,
    priorityId: row.priority?.id ?? null,
    severityId: row.severity?.id ?? null,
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
