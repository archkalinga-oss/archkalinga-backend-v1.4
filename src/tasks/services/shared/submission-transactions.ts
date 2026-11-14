import { lockIdentity, lockProject } from '../../../database/locks.js';
import { orderedIdentityIds } from '../../helpers/shared/ordered-identity-ids.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { validateSourceReferences } from '../tasks/task-submission-documents.js';
import { lockActorAndProject } from './lock-actor-and-project.js';
import { replayTaskSubmission } from './replay-task-submission.js';

import type { EntityManager } from 'typeorm';
import type { ITaskFormOperationContext } from '../../interfaces/task-form-operation-context.interface.js';

export async function preflightTaskSubmission(
  manager: EntityManager,
  formOperationContext: ITaskFormOperationContext,
  retryPayload: unknown,
) {
  const {
    taskSelections,
    scope: retryScope,
    starterDocuments,
  } = formOperationContext;
  const { projectId, actorUserId } = retryScope;
  await lockActorAndProject(manager, projectId, actorUserId);
  if (taskSelections.assigneeUserIds !== undefined)
    await resolveTaskAssignees(manager, projectId, taskSelections);
  const replayedResult = await replayTaskSubmission(
    manager,
    retryScope,
    retryPayload,
  );
  if (replayedResult) return replayedResult;
  if (taskSelections.assigneeUserIds === undefined)
    await resolveTaskAssignees(manager, projectId, taskSelections);
  await validateSourceReferences(
    manager,
    projectId,
    actorUserId,
    starterDocuments,
  );
  return undefined;
}

export async function lockAndReplayTaskSubmission(
  manager: EntityManager,
  formOperationContext: ITaskFormOperationContext,
  retryPayload: unknown,
) {
  const {
    taskSelections,
    scope: retryScope,
    starterDocuments,
  } = formOperationContext;
  const { projectId, actorUserId } = retryScope;
  // Discover identity lock targets before taking the project lock.
  const selectedUserIds = [
    ...(await resolveTaskAssignees(manager, projectId, taskSelections)),
    ...(await resolveMemberships(
      manager,
      projectId,
      taskSelections.reporteeMembershipId
        ? [taskSelections.reporteeMembershipId]
        : [],
    )),
  ];
  for (const id of orderedIdentityIds(actorUserId, selectedUserIds))
    await lockIdentity(manager, id);
  await lockProject(manager, projectId);
  // Direct-user offers must still target enabled users when replaying under the lock.
  if (taskSelections.assigneeUserIds !== undefined)
    await resolveTaskAssignees(manager, projectId, taskSelections);
  const replayedResult = await replayTaskSubmission(
    manager,
    retryScope,
    retryPayload,
  );
  if (replayedResult) return replayedResult;
  await validateSourceReferences(
    manager,
    projectId,
    actorUserId,
    starterDocuments,
  );
  return undefined;
}
