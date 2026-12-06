import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { requireTaskAccess } from '../shared/access.js';
import { readTask } from './read-tasks.js';

/** A successful reportee handoff may remove the submitting manager's read access. */
export async function readSubmittedTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  reporteeChanged: boolean,
) {
  if (reporteeChanged) {
    try {
      await requireTaskAccess(manager, projectId, taskId, actorUserId);
    } catch (error) {
      if (error instanceof DomainError && error.code === 'NOT_FOUND')
        return null;
      throw error;
    }
  }
  return readTask(manager, projectId, taskId, actorUserId);
}
