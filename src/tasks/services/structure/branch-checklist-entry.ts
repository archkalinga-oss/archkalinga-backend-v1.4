import { assertBranchChecklist } from '../../rules/branch-checklist.js';
import type { EntityManager } from 'typeorm';
import { recordActivityAndQueueDelivery } from '../../../activity/record-activity.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import {
  findSavedRequestResult,
  saveRequestResult,
} from '../../../common/request-deduplication/saved-request-results.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type { BranchChecklistEntryDto } from '../../dtos/structure/task-structure.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { Task } from '../../entities/task.entity.js';
import {
  hasPermission,
  requireTaskAccess,
  validateAssignees,
} from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { taskUserReferences } from '../../queries/shared/task-user-references.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';

export async function branchChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  input: BranchChecklistEntryDto,
  options: { recalculate?: boolean } = {},
) {
  const entry = requireFound(
    await manager.findOne(Checklist, {
      relations: { task: true, linkedChildTask: true, project: true },
      select: {
        task: { id: true, pkid: true },
        linkedChildTask: { id: true, pkid: true },
        project: { id: true, pkid: true },
      },
      where: { id: entryId, project: { id: projectId } },
    }),
  );
  const access = await requireTaskAccess(
    manager,
    projectId,
    entry.task!.id,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: 'BRANCH',
    scope: 'CHECKLIST' as const,
    checklistEntryId: entryId,
    idempotencyKey: input.idempotencyKey,
  };
  const saved = await findSavedRequestResult(manager, scope, input);
  if (saved !== undefined) {
    if (
      typeof saved !== 'object' ||
      !saved ||
      !('childTaskId' in saved) ||
      typeof saved.childTaskId !== 'string'
    )
      throw new Error('Invalid saved branch');
    await requireTaskAccess(manager, projectId, saved.childTaskId, userId);
    return { ...saved, replayed: true };
  }
  assertBranchChecklist(input.checklist);
  assertRevision(entry.revision, input.expectedRevision);
  if (
    !access.isAssignee ||
    !hasPermission(access.project.permissions, 'tasks.create')
  )
    throw new DomainError('BRANCH_FORBIDDEN', 403);
  if (
    (entry.linkedChildTask?.id ?? null) ||
    entry.effectiveStage === 'DONE' ||
    entry.effectiveStage === 'IN_REVIEW'
  )
    throw new DomainError('BRANCH_REQUIRES_UNFINISHED_ACTIVE_WORK');
  await assertOpenParent(manager, projectId, entry.task!.id);
  const users = await resolveMemberships(
    manager,
    projectId,
    input.assigneeMembershipIds,
  );
  await validateAssignees(manager, projectId, users);
  const child = new Task();
  child.project = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  child.parentTask = requireFound(
    await findTaskByPublicId(manager, projectId, entry.task!.id),
  );
  const actor = requireFound(
    await manager.findOne(User, {
      select: { id: true, pkid: true },
      where: { id: userId },
    }),
  );
  child.reportee = actor;
  child.createdBy = actor;
  child.title = input.title ?? entry.title;
  child.description = entry.description;
  child.durationDays = entry.durationDays;
  child.earliestStartDate = entry.earliestStartDate;
  child.manualStartDate = entry.manualStartDate;
  child.manualFinishDate = entry.manualFinishDate;
  await manager.save(child);
  const assignees = await taskUserReferences(manager, users);
  for (const assigned of users)
    await manager.insert(TaskAssignee, {
      project: { pkid: entry.project!.pkid },
      task: { pkid: child.pkid },
      user: { pkid: requireFound(assignees.get(assigned)).pkid },
    });
  const todo = requireFound(
    await manager.findOneBy(ProjectStatus, {
      project: { id: projectId },
      canonical: true,
      stage: 'TODO',
    }),
  );
  for (const [rank, item] of input.checklist.entries())
    await manager.insert(Checklist, {
      project: { pkid: entry.project!.pkid },
      task: { pkid: child.pkid },
      title: item.title,
      rank,
      status: { pkid: todo.pkid },
      effectiveStage: 'TODO',
    });
  await manager.update(
    Checklist,
    { id: entryId },
    {
      linkedChildTask: { pkid: child.pkid },
      status: null,
      effectiveStage: null,
      durationDays: null,
      earliestStartDate: null,
      manualStartDate: null,
      manualFinishDate: null,
      revision: entry.revision + 1,
    },
  );
  const run =
    options.recalculate === false
      ? {}
      : await recalculateProject(
          manager,
          projectId,
          userId,
          'CHECKLIST_BRANCHED',
        );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.task!.id,
    eventType: 'CHECKLIST_BRANCHED',
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    metadata: { childTaskId: child.id, ...run },
  });
  const result = { childTaskId: child.id };
  await saveRequestResult(manager, scope, input, result);
  return { ...result, replayed: false };
}
