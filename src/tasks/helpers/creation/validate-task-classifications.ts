import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';

export async function validateTaskClassifications(
  manager: EntityManager,
  projectId: string,
  input: Pick<TaskRecordInput, 'taskTypeId' | 'priorityId' | 'severityId'> & {
    labelIds?: string[];
  },
  failure?: 'INVALID_CLASSIFICATION',
): Promise<void> {
  const selections: [string, string | null | undefined][] = [
    ['project_task_types', input.taskTypeId],
    ['project_priorities', input.priorityId],
    ['project_severities', input.severityId],
    ...(input.labelIds ?? []).map((id): [string, string] => [
      'project_labels',
      id,
    ]),
  ];

  for (const [table, id] of selections) {
    if (!id) continue;

    const rows = await queryRows<{ id: string }>(
      manager,
      `select id from ${table}_uuid_rows
         where id=$1 and project_id=$2 and active`,
      [id, projectId],
    );

    if (!rows.length && failure) throw new DomainError(failure, 400);
    requireFound(rows[0]);
  }
}
