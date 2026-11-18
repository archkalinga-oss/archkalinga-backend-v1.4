import { IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { requireAssignmentOfferContext } from '../shared/require-assignment-offer-context.js';

/** Minimal recipient projection; never loads task descriptions, files or other people. */
export async function readAssignmentOffer(
  manager: EntityManager,
  projectId: string,
  assignmentId: string,
  userId: string,
) {
  await requireAssignmentOfferContext(manager, projectId, userId);
  const offer = requireFound(
    await manager.findOne(TaskAssignee, {
      where: {
        id: assignmentId,
        project: { id: projectId },
        user: { id: userId },
        task: { deletedAt: IsNull() },
      },
      relations: { task: true, project: { workspace: true } },
      select: {
        pkid: true,
        id: true,
        revision: true,
        status: true,
        decidedAt: true,
        task: { id: true, pkid: true, title: true },
        project: {
          id: true,
          pkid: true,
          name: true,
          workspace: { id: true, pkid: true, name: true },
        },
      },
    }),
  );
  const project = requireFound(offer.project);
  const workspace = requireFound(project.workspace);
  return {
    id: offer.id,
    revision: offer.revision,
    status: offer.status,
    decidedAt: offer.decidedAt?.toISOString() ?? null,
    taskId: requireFound(offer.task).id,
    title: requireFound(offer.task).title,
    projectId: project.id,
    projectName: project.name,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    canDecide: offer.status === 'PENDING',
  };
}
