import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { taskRecordDependencies } from './task-record-dependencies.js';

export async function validateTaskDependencies(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskRecordInput,
): Promise<void> {
  const dependencies = taskRecordDependencies(input);

  const predecessorIds = dependencies.map((edge) => edge.dependsOnTaskId);

  if (new Set(predecessorIds).size !== predecessorIds.length) {
    throw new DomainError('DUPLICATE_PREDECESSOR');
  }

  for (const predecessorId of predecessorIds) {
    await requireTaskAccess(manager, projectId, predecessorId, userId);
  }
}
