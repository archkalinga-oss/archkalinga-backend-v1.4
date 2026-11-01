import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { RequestResultScope } from '../../../common/request-deduplication/interfaces/request-result-scope.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { compensateUpload } from '../../../common/storage/compensate-upload.js';
import { Storage } from '../../../common/storage/storage.js';
import { Database } from '../../../database/database.js';
import { lockIdentity, lockProject } from '../../../database/locks.js';
import type { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import { lockActorAndProject } from '../../helpers/transactions/lock-actor-and-project.js';
import { orderedIdentityIds } from '../../helpers/transactions/ordered-identity-ids.js';
import type { TaskSubmissionFile } from '../../interfaces/task-submission-file.js';
import type { UploadedTaskFile } from '../../interfaces/uploaded-task-file.js';
import { requireProjectAccess } from '../../queries/shared/access.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { readTask } from '../../queries/tasks/read-tasks.js';
import { validateTaskSubmission } from '../../rules/validate-task-submission.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';
import {
  createSubmissionDocuments,
  validateSourceReferences,
} from './task-submission-documents.js';
import { taskSubmissionLimits } from './task-submission-limits.js';
import {
  createSubmissionTask,
  linkSubmissionDependencies,
  saveSubmissionSchedulingInputs,
} from './task-submission-records.js';

async function replay(
  manager: EntityManager,
  scope: RequestResultScope,
  request: unknown,
) {
  await requireProjectAccess(manager, scope.projectId, scope.actorUserId);
  const found = await findSavedRequestResult(manager, scope, request);
  if (found === undefined) return undefined;
  if (
    typeof found !== 'object' ||
    found === null ||
    !('taskId' in found) ||
    typeof found.taskId !== 'string' ||
    !('runId' in found) ||
    typeof found.runId !== 'string'
  )
    throw new Error('Invalid saved task-submission result');
  return {
    receipt: { taskId: found.taskId, runId: found.runId },
    current: await readTask(
      manager,
      scope.projectId,
      found.taskId,
      scope.actorUserId,
    ),
    replayed: true,
  };
}

export async function createTaskSubmission(
  db: Database,
  storage: Storage,
  projectId: string,
  userId: string,
  input: TaskSubmissionDto,
  files: TaskSubmissionFile[],
) {
  const metadata = validateTaskSubmission(input, files, taskSubmissionLimits());
  const request = {
    ...input,
    task: { ...input.task, assigneeUserIds: [] },
    files: metadata,
    membershipIds: input.task.assigneeMembershipIds,
  };
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    operationName: 'CREATE_TASK_SUBMISSION',
    scope: 'PROJECT',
    idempotencyKey: input.idempotencyKey,
  };
  const preflight = await db.transaction(async (manager) => {
    await lockActorAndProject(manager, projectId, userId);
    const previous = await replay(manager, scope, request);
    if (previous) return previous;
    await validateSourceReferences(manager, projectId, userId, input);
    return undefined;
  });
  if (preflight) return preflight;
  const uploaded: UploadedTaskFile[] = [];
  const attemptedKeys: string[] = [];
  try {
    for (const file of files) {
      const storageKey = `${projectId}/task-submissions/${randomUUID()}`;
      attemptedKeys.push(storageKey);
      await storage.put(storageKey, file.bytes, file.contentType);
      uploaded.push({
        ...requireFound(metadata.find((meta) => meta.fileKey === file.fileKey)),
        storageKey,
      });
    }
    const result = await db.transaction(async (manager) => {
      const users = await resolveMemberships(
        manager,
        projectId,
        input.task.assigneeMembershipIds,
      );
      for (const id of orderedIdentityIds(userId, users))
        await lockIdentity(manager, id);
      await lockProject(manager, projectId);
      const previous = await replay(manager, scope, request);
      if (previous) return previous;
      await validateSourceReferences(manager, projectId, userId, input);
      const taskId = await createSubmissionTask(
        manager,
        projectId,
        userId,
        input,
      );
      const { entries, entryIds } = await saveSubmissionSchedulingInputs(
        manager,
        projectId,
        taskId,
        input,
      );
      await linkSubmissionDependencies(
        manager,
        projectId,
        taskId,
        userId,
        input,
        entryIds,
      );
      await createSubmissionDocuments(
        manager,
        projectId,
        taskId,
        userId,
        input,
        entryIds,
        uploaded,
      );
      const run = await recalculateProject(
        manager,
        projectId,
        userId,
        'TASK_SUBMISSION_CREATED',
      );
      const receipt = { taskId, runId: run.runId };
      await saveRequestResult(manager, scope, request, receipt);
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        taskId,
        eventType: 'TASK_SUBMISSION_CREATED',
        resourceType: 'TASK',
        resourceId: taskId,
        metadata: { ...run, checklistCount: entries.length },
      });
      return {
        receipt,
        current: await readTask(manager, projectId, taskId, userId),
        replayed: false,
      };
    });
    if (result.replayed)
      for (const key of attemptedKeys) await compensateUpload(db, storage, key);
    return result;
  } catch (error) {
    for (const key of attemptedKeys) await compensateUpload(db, storage, key);
    throw error;
  }
}
