import { requireFound } from "../../common/errors/domain-error.js";
import type { Workspace } from "../entities/workspace.entity.js";
import type { WorkspaceRole } from "../entities/workspace-role.entity.js";
import type { WorkspaceMember } from "../entities/workspace-member.entity.js";

/** Established UUID public fields; relation objects and internal keys stay private. */
export function workspaceResponse(row: Workspace) {
  return {
    id: row.id,
    name: row.name,
    discoveryEnabled: row.discoveryEnabled,
    archivedAt: row.archivedAt,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    createdByUserId: requireFound(row.createdBy).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function workspaceRoleResponse(row: WorkspaceRole) {
  return {
    id: row.id,
    name: row.name,
    permissions: row.permissions,
    protected: row.protected,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    workspaceId: requireFound(row.workspace).id,
  };
}

/** Established UUID public fields; relation objects and internal keys stay private. */
export function workspaceMemberResponse(row: WorkspaceMember) {
  return {
    id: row.id,
    active: row.active,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    workspaceId: requireFound(row.workspace).id,
    userId: requireFound(row.user).id,
    roleId: requireFound(row.role).id,
  };
}
