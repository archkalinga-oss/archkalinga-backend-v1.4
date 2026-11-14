import { IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import { WorkspaceMember } from '../../../workspaces/entities/workspace-member.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';

/** Recipient-only offer access never grants project or task access. */
export async function requireAssignmentOfferContext(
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
      select: { pkid: true, id: true, workspace: { pkid: true, id: true } },
    }),
  );
  requireFound(
    await manager.findOne(User, {
      where: { id: userId, disabledAt: IsNull() },
      select: { pkid: true, id: true },
    }),
  );
  if (
    await manager.exists(TaskAssignee, {
      where: {
        project: { id: projectId },
        user: { id: userId },
        task: { deletedAt: IsNull() },
      },
    })
  )
    return;
  const member = await manager.exists(ProjectMembership, {
    where: { project: { id: projectId }, user: { id: userId }, active: true },
  });
  const workspaceMember = await manager.exists(WorkspaceMember, {
    where: {
      workspace: { id: requireFound(project.workspace).id },
      user: { id: userId },
      active: true,
    },
  });
  requireFound(member && workspaceMember ? project : null);
}
