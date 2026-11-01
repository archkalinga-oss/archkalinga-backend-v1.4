import type { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { requireFound } from '../../../common/errors/domain-error.js';

/** Explicit UUID response projection; relations must be selected by the owning query. */
export function publicChecklistDependencyFields(row: ChecklistDependency) {
  return {
    id: row.id,
    type: row.type,
    lagDays: row.lagDays,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    predecessorId: requireFound(row.predecessor).id,
    successorId: requireFound(row.successor).id,
  };
}

/** Only identity fields are loaded from relations, including related users. */
export const checklistDependencyResponseRelations = {
  relations: { project: true, predecessor: true, successor: true },
  select: {
    project: { id: true, pkid: true },
    predecessor: { id: true, pkid: true },
    successor: { id: true, pkid: true },
  },
} as const;
