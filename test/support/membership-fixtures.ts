import type { EntityManager } from "typeorm";
import { User } from "../../src/users/entities/user.entity.js";
import { Workspace } from "../../src/workspaces/entities/workspace.entity.js";
import { WorkspaceRole } from "../../src/workspaces/entities/workspace-role.entity.js";
import { WorkspaceMember } from "../../src/workspaces/entities/workspace-member.entity.js";
import { Project } from "../../src/projects/entities/project.entity.js";
import { ProjectRole } from "../../src/projects/entities/project-role.entity.js";
import { ProjectMembership } from "../../src/projects/entities/project-membership.entity.js";

/** Test-only setup uses real UUID resolution and the same scoped relations as application writes. */
export async function addWorkspaceMember(
  manager: EntityManager,
  workspaceId: string,
  userId: string,
  roleId: string,
): Promise<void> {
  const workspace = await manager.findOneByOrFail(Workspace, {
    id: workspaceId,
  });
  const user = await manager.findOneByOrFail(User, { id: userId });
  const role = await manager.findOneByOrFail(WorkspaceRole, {
    id: roleId,
    workspace: { id: workspaceId },
  });
  await manager.insert(WorkspaceMember, {
    workspace: { pkid: workspace.pkid },
    user: { pkid: user.pkid },
    role: { pkid: role.pkid },
  });
}

export async function addProjectMember(
  manager: EntityManager,
  projectId: string,
  userId: string,
  roleId: string,
): Promise<void> {
  const project = await manager.findOneByOrFail(Project, { id: projectId });
  const user = await manager.findOneByOrFail(User, { id: userId });
  const role = await manager.findOneByOrFail(ProjectRole, {
    id: roleId,
    project: { id: projectId },
  });
  await manager.insert(ProjectMembership, {
    project: { pkid: project.pkid },
    user: { pkid: user.pkid },
    role: { pkid: role.pkid },
  });
}
