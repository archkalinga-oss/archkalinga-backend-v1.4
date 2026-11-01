import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';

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
      (
        await queryRows<{ user_id: string }>(
          manager,
          'select user_id from project_memberships_uuid_rows where id=$1 and project_id=$2 and active',
          [id, projectId],
        )
      )[0],
    );
    result.push(member.user_id);
  }
  return result;
}
