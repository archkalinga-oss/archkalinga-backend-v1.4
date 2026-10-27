import type { ChecklistEntry } from "../entities/checklist-entry.entity.js";
import { requireFound } from "../../common/errors/domain-error.js";

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicChecklistEntryFields(row: ChecklistEntry) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    rank: row.rank,
    effectiveStage: row.effectiveStage,
    deletedAt: row.deletedAt,
    durationDays: row.durationDays,
    earliestStartDate: row.earliestStartDate,
    manualStartDate: row.manualStartDate,
    manualFinishDate: row.manualFinishDate,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    taskId: requireFound(row.task).id,
    statusId: row.status?.id ?? null,
    linkedChildTaskId: row.linkedChildTask?.id ?? null,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const checklistEntryResponseRelations = {
  relations: { project: true, task: true, status: true, linkedChildTask: true },
  select: {
    project: { id: true, pkid: true },
    task: { id: true, pkid: true },
    status: { id: true, pkid: true },
    linkedChildTask: { id: true, pkid: true },
  },
} as const;
