import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';
import { resolveMemberships } from './resolve-memberships.js';

/** Pending offers target enabled app users; acceptance separately requires membership. */
export async function resolveTaskAssignees(
  manager: EntityManager,
  projectId: string,
  input: { assigneeUserIds?: string[]; assigneeMembershipIds?: string[] },
): Promise<string[]> {
  if (input.assigneeUserIds === undefined)
    return resolveMemberships(
      manager,
      projectId,
      input.assigneeMembershipIds ?? [],
    );
  if (input.assigneeMembershipIds?.length)
    throw new DomainError('AMBIGUOUS_ASSIGNEES', 400);
  if (new Set(input.assigneeUserIds).size !== input.assigneeUserIds.length)
    throw new DomainError('DUPLICATE_ASSIGNEE', 400);
  for (const userId of input.assigneeUserIds) {
    const rows = await queryRows(
      manager,
      'select id from users_uuid_rows where id=$1 and disabled_at is null',
      [userId],
    );
    if (!rows.length) throw new DomainError('ASSIGNEE_UNAVAILABLE', 400);
  }
  return input.assigneeUserIds;
}
