import { requireFound } from '../../common/errors/domain-error.js';
import type { Project } from '../entities/project.entity.js';
import type { ProjectRole } from '../entities/project-role.entity.js';
import type { ProjectMembership } from '../entities/project-membership.entity.js';
import type { ProjectStatus } from '../entities/project-status.entity.js';
import type { ProjectTaskType } from '../entities/project-task-type.entity.js';
import type { ProjectPriority } from '../entities/project-priority.entity.js';
import type { ProjectSeverity } from '../entities/project-severity.entity.js';
import type { ProjectLabel } from '../entities/project-label.entity.js';

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectResponse(row: Project) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    archivedAt: row.archivedAt,
    plannedStartDate: row.plannedStartDate,
    requiredFinishDate: row.requiredFinishDate,
    scheduleInputRevision: row.scheduleInputRevision,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    workspaceId: requireFound(row.workspace).id,
    createdByUserId: requireFound(row.createdBy).id,
    currentScheduleRunId: row.currentScheduleRun?.id ?? null,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectRoleResponse(row: ProjectRole) {
  return {
    id: row.id,
    name: row.name,
    permissions: row.permissions,
    protected: row.protected,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectMembershipResponse(row: ProjectMembership) {
  return {
    id: row.id,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
    userId: requireFound(row.user).id,
    roleId: requireFound(row.role).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectStatusResponse(row: ProjectStatus) {
  return {
    id: row.id,
    name: row.name,
    stage: row.stage,
    canonical: row.canonical,
    active: row.active,
    color: row.color,
    rank: row.rank,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectTaskTypeResponse(row: ProjectTaskType) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    description: row.description,
    rank: row.rank,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectPriorityResponse(row: ProjectPriority) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    description: row.description,
    rank: row.rank,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectSeverityResponse(row: ProjectSeverity) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    description: row.description,
    rank: row.rank,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function projectLabelResponse(row: ProjectLabel) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    description: row.description,
    rank: row.rank,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    projectId: requireFound(row.project).id,
  };
}
