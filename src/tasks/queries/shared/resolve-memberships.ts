import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';

export async function resolveMemberships(
  manager: EntityManager,
  projectId: string,
  ids: string[],
): Promise<string[]> {
  if (new Set(ids).size !== ids.length)
    throw new DomainError('DUPLICATE_ASSIGNEE');
  const result: string[] = [];
  for (const id of ids) {
    const member = requireFound(
      await manager.findOne(ProjectMembership, {
        where: { id, project: { id: projectId }, active: true },
        relations: { user: true },
        select: { pkid: true, id: true, user: { pkid: true, id: true } },
      }),
    );
    result.push(requireFound(member.user).id);
  }
  return result;
}
