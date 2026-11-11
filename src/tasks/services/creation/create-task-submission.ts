import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { saveTaskWizardDetails } from './save-task-wizard-details.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { publicTaskFields } from '../../queries/tasks/public-task-fields.js';
import type { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';
import { editTaskSubmission } from '../updates/edit-task-submission.js';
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
import {
  requireProjectAccess,
  requireTaskAccess,
  requireManager,
} from '../../queries/shared/access.js';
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
  if (scope.operationName === 'EDIT_TASK_SUBMISSION' && scope.taskId) {
    requireManager(
      await requireTaskAccess(
        manager,
        scope.projectId,
        scope.taskId,
        scope.actorUserId,
      ),
    );
  }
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
  edit?: { taskId: string; patch: EditTaskSubmissionDto },
) {
  const metadata = validateTaskSubmission(input, files, taskSubmissionLimits());
  const request = edit
    ? { ...edit.patch, files: metadata }
    : {
        ...input,
        task: {
          ...input.task,
          assigneeUserIds: input.task.assigneeUserIds ?? [],
        },
        files: metadata,
        membershipIds: [
          ...new Set([
            ...input.task.assigneeMembershipIds,
            ...(input.task.reporteeMembershipId
              ? [input.task.reporteeMembershipId]
              : []),
          ]),
        ],
      };
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    operationName: edit ? 'EDIT_TASK_SUBMISSION' : 'CREATE_TASK_SUBMISSION',
    ...(edit ? { taskId: edit.taskId } : {}),
    scope: edit ? 'TASK' : 'PROJECT',
    idempotencyKey: input.idempotencyKey,
  };
  const preflight = await db.transaction(async (manager) => {
    await lockActorAndProject(manager, projectId, userId);
    if (input.task.assigneeUserIds !== undefined)
      await resolveTaskAssignees(manager, projectId, input.task);
    const previous = await replay(manager, scope, request);
    if (previous) return previous;
    await resolveTaskAssignees(manager, projectId, input.task);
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
      const users = [
        ...(await resolveTaskAssignees(manager, projectId, input.task)),
        ...(await resolveMemberships(
          manager,
          projectId,
          input.task.reporteeMembershipId
            ? [input.task.reporteeMembershipId]
            : [],
        )),
      ];
      for (const id of orderedIdentityIds(userId, users))
        await lockIdentity(manager, id);
      await lockProject(manager, projectId);
      if (input.task.assigneeUserIds !== undefined)
        await resolveTaskAssignees(manager, projectId, input.task);
      const previous = await replay(manager, scope, request);
      if (previous) return previous;
      await validateSourceReferences(manager, projectId, userId, input);
      let taskId: string;
      let checklistCount = 0;
      if (edit) {
        taskId = edit.taskId;
        await editTaskSubmission(
          manager,
          projectId,
          taskId,
          userId,
          edit.patch,
          input,
          uploaded,
        );
      } else {
        taskId = await createSubmissionTask(manager, projectId, userId, input);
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
        checklistCount = entries.length;
        await createSubmissionDocuments(
          manager,
          projectId,
          taskId,
          userId,
          input,
          entryIds,
          uploaded,
        );
      }
      if (input.task.reporteeMembershipId !== undefined)
        await saveTaskWizardDetails(
          manager,
          projectId,
          taskId,
          {
            reporteeMembershipId: input.task.reporteeMembershipId,
          },
          userId,
        );
      const run = await recalculateProject(
        manager,
        projectId,
        userId,
        edit ? 'TASK_SUBMISSION_EDITED' : 'TASK_SUBMISSION_CREATED',
      );
      const receipt = { taskId, runId: run.runId };
      await saveRequestResult(manager, scope, request, receipt);
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        taskId,
        eventType: edit ? 'TASK_SUBMISSION_EDITED' : 'TASK_SUBMISSION_CREATED',
        resourceType: 'TASK',
        resourceId: taskId,
        after: publicTaskFields(
          requireFound(await findTaskByPublicId(manager, projectId, taskId)),
        ),
        metadata: {
          ...run,
          checklistCount,
          ...(input.task.manualScheduleReason
            ? { reason: input.task.manualScheduleReason }
            : {}),
        },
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
