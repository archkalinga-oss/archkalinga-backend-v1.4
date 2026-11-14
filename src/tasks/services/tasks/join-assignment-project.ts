import { IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import { ProjectRole } from '../../../projects/entities/project-role.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import { WorkspaceMember } from '../../../workspaces/entities/workspace-member.entity.js';
import { WorkspaceRole } from '../../../workspaces/entities/workspace-role.entity.js';

/** Called only after validating a pending recipient decision under identity/project locks. */
export async function joinAssignmentProject(
  manager: EntityManager,
  projectId: string,
  userId: string,
): Promise<void> {
  const project = requireFound(
    await manager.findOne(Project, {
      where: {
        id: projectId,
        archivedAt: IsNull(),
        workspace: { archivedAt: IsNull() },
      },
      relations: { workspace: true },
      select: { id: true, pkid: true, workspace: { id: true, pkid: true } },
    }),
  );
  const workspace = requireFound(project.workspace);
  const user = requireFound(
    await manager.findOne(User, {
      where: { id: userId, disabledAt: IsNull() },
      select: { id: true, pkid: true },
    }),
  );
  await joinWorkspace(manager, workspace, user);
  await joinProject(manager, project, user);
}

async function joinWorkspace(
  manager: EntityManager,
  workspace: NonNullable<Project['workspace']>,
  user: User,
): Promise<void> {
  const workspaceMember = await manager.findOne(WorkspaceMember, {
    where: { workspace: { id: workspace.id }, user: { id: user.id } },
  });
  if (!workspaceMember?.active) {
    const role = requireFound(
      await manager.findOneBy(WorkspaceRole, {
        workspace: { id: workspace.id },
        name: 'Member',
        protected: true,
      }),
    );
    await manager.save(
      WorkspaceMember,
      manager.create(WorkspaceMember, {
        ...workspaceMember,
        workspace,
        user,
        role,
        active: true,
        revision: workspaceMember ? workspaceMember.revision + 1 : 1,
        updatedAt: new Date(),
      }),
    );
  }
}

async function joinProject(
  manager: EntityManager,
  project: Project,
  user: User,
): Promise<void> {
  const projectMember = await manager.findOne(ProjectMembership, {
    where: { project: { id: project.id }, user: { id: user.id } },
  });
  if (!projectMember?.active) {
    const role = requireFound(
      await manager.findOneBy(ProjectRole, {
        project: { id: project.id },
        name: 'Member',
        protected: true,
      }),
    );
    await manager.save(
      ProjectMembership,
      manager.create(ProjectMembership, {
        ...projectMember,
        project,
        user,
        role,
        active: true,
        revision: projectMember ? projectMember.revision + 1 : 1,
        updatedAt: new Date(),
      }),
    );
  }
}
