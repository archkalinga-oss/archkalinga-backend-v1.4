import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { ITaskPersistenceInput } from '../../interfaces/task-persistence-input.interface.js';
import { requireTaskAccess } from '../shared/access.js';

export async function validateTaskDependencies(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: ITaskPersistenceInput,
): Promise<void> {
  const dependencies = input.dependencies;

  const predecessorIds = dependencies.map((edge) => edge.predecessorTaskId);

  if (new Set(predecessorIds).size !== predecessorIds.length) {
    throw new DomainError('DUPLICATE_PREDECESSOR');
  }

  for (const predecessorId of predecessorIds) {
    await requireTaskAccess(manager, projectId, predecessorId, userId);
  }
}
