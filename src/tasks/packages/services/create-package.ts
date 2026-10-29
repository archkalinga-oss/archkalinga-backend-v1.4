import {
  createPackageTask,
  savePackageSchedulingInputs,
  linkPackageDependencies,
} from './package-task.js';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { Database } from '../../../database/database.js';
import { lockIdentity, lockProject } from '../../../database/locks.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../request-retries/saved-request-results.js';
import type { RequestResultScope } from '../../../request-retries/interfaces/request-result-scope.js';
import { Storage } from '../../../file-storage/storage.js';
import { compensateUpload } from '../../../file-storage/compensate-upload.js';
import { requireProjectAccess } from '../../queries/access.js';
import { resolveMemberships } from '../../services/create-task.js';
import { readTask } from '../../queries/read-tasks.js';
import { recalculateProject } from '../../../scheduling/services/recalculate-project.js';
import { validatePackage } from '../rules/validate-package.js';
import { packageLimits } from './package-limits.js';
import {
  validateSourceReferences,
  createPackageDocuments,
} from './package-documents.js';
import type { PackageDto } from '../dtos/package.dto.js';
import type { PackageFile } from '../interfaces/package-file.js';
import type { UploadedPackageFile } from '../interfaces/uploaded-package-file.js';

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
    throw new Error('Invalid saved package result');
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

export async function createPackage(
  db: Database,
  storage: Storage,
  projectId: string,
  userId: string,
  input: PackageDto,
  files: PackageFile[],
) {
  const metadata = validatePackage(input, files, packageLimits());
  const request = {
    ...input,
    task: { ...input.task, assigneeUserIds: [] },
    files: metadata,
    membershipIds: input.task.assigneeMembershipIds,
  };
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    operationName: 'CREATE_PACKAGE',
    scope: 'PROJECT',
    idempotencyKey: input.idempotencyKey,
  };
  const preflight = await db.transaction(async (manager) => {
    await lockIdentity(manager, userId);
    await lockProject(manager, projectId);
    const previous = await replay(manager, scope, request);
    if (previous) return previous;
    await validateSourceReferences(manager, projectId, userId, input);
    return undefined;
  });
  if (preflight) return preflight;
  const uploaded: UploadedPackageFile[] = [];
  const attemptedKeys: string[] = [];
  try {
    for (const file of files) {
      const storageKey = `${projectId}/packages/${randomUUID()}`;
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
      for (const id of [...new Set([userId, ...users])].sort())
        await lockIdentity(manager, id);
      await lockProject(manager, projectId);
      const previous = await replay(manager, scope, request);
      if (previous) return previous;
      await validateSourceReferences(manager, projectId, userId, input);
      const taskId = await createPackageTask(manager, projectId, userId, input);
      const { entries, entryIds } = await savePackageSchedulingInputs(
        manager,
        projectId,
        taskId,
        input,
      );
      await linkPackageDependencies(
        manager,
        projectId,
        taskId,
        userId,
        input,
        entryIds,
      );
      await createPackageDocuments(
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
        'PACKAGE_CREATED',
      );
      const receipt = { taskId, runId: run.runId };
      await saveRequestResult(manager, scope, request, receipt);
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        taskId,
        eventType: 'PACKAGE_CREATED',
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
