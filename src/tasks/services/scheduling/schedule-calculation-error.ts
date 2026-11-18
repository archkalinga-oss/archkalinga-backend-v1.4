import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { IScheduleCalculationInput } from '../../interfaces/schedule-calculation-input.interface.js';
import { scheduleTargetAccess } from '../../queries/scheduling/schedule-access.js';

/** A project-wide calculation must not reveal an inaccessible item's identity. */
export async function authorizedScheduleError(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: IScheduleCalculationInput,
  error: unknown,
): Promise<never> {
  if (!(error instanceof DomainError)) throw error;
  const details = error.details;
  if (
    !details ||
    typeof details !== 'object' ||
    !('id' in details) ||
    typeof details.id !== 'string'
  )
    throw error;
  const item = input.items.find((candidate) => candidate.id === details.id);
  if (!item) throw new DomainError(error.code, error.status);
  try {
    await scheduleTargetAccess(manager, projectId, item.kind, item.id, userId);
  } catch (accessError) {
    if (
      accessError instanceof DomainError &&
      [403, 404].includes(accessError.status)
    )
      throw new DomainError(error.code, error.status);
    throw accessError;
  }
  throw error;
}
