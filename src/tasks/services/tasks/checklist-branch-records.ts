import type { EntityManager } from 'typeorm';
import type { ActivityInput } from '../../../activity/interfaces/activity-input.js';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import type { BranchChecklistEntryDto } from '../../dtos/tasks/task-structure.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { IChecklistBranchContext } from '../../interfaces/checklist-branch-context.interface.js';
import {
  hasPermission,
  requireTaskAccess,
} from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { assertBranchChecklist } from '../../rules/checklists/branch-checklist.js';
import { saveNewTaskRecords } from './save-new-task-records.js';

export async function loadChecklistBranch(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  actorUserId: string,
): Promise<IChecklistBranchContext> {
  const sourceChecklistEntity = requireFound(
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
  const taskAccess = await requireTaskAccess(
    manager,
    projectId,
    sourceChecklistEntity.task!.id,
    actorUserId,
  );
  return { entry: sourceChecklistEntity, access: taskAccess };
}

export async function persistChecklistBranch(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  actorUserId: string,
  branchChecklistEntryDto: BranchChecklistEntryDto,
  context: IChecklistBranchContext,
) {
  const { entry: sourceChecklistEntity, access: taskAccess } = context;
  assertBranchChecklist(branchChecklistEntryDto.checklist);
  assertRevision(
    sourceChecklistEntity.revision,
    branchChecklistEntryDto.expectedRevision,
  );
  if (
    !taskAccess.isAssignee ||
    !hasPermission(taskAccess.project.permissions, 'tasks.create')
  )
    throw new DomainError('BRANCH_FORBIDDEN', 403);
  if (
    (sourceChecklistEntity.linkedChildTask?.id ?? null) ||
    sourceChecklistEntity.effectiveStage === 'DONE' ||
    sourceChecklistEntity.effectiveStage === 'IN_REVIEW'
  )
    throw new DomainError('BRANCH_REQUIRES_UNFINISHED_ACTIVE_WORK');
  await assertOpenParent(manager, projectId, sourceChecklistEntity.task!.id);
  const assigneeUserIds = await resolveTaskAssignees(
    manager,
    projectId,
    branchChecklistEntryDto,
  );
  if (!branchChecklistEntryDto.title)
    throw new DomainError('BRANCH_TITLE_REQUIRED', 400);
  const { task: childTaskEntity, checklistEntries } = await saveNewTaskRecords(
    manager,
    {
      projectId,
      actorUserId,
      assigneeUserIds,
      input: {
        title: branchChecklistEntryDto.title,
        description: '',
        parentTaskId: sourceChecklistEntity.task!.id,
        dependencies: [],
        checklist: branchChecklistEntryDto.checklist.map((item) => ({
          title: item.title,
          description: '',
        })),
      },
    },
  );
  await manager.update(
    Checklist,
    { id: entryId },
    {
      linkedChildTask: { pkid: childTaskEntity.pkid },
      status: null,
      effectiveStage: null,
      durationDays: null,
      earliestStartDate: null,
      manualStartDate: null,
      manualFinishDate: null,
      revision: sourceChecklistEntity.revision + 1,
    },
  );
  const activity: ActivityInput = {
    projectId,
    actorUserId,
    taskId: requireFound(sourceChecklistEntity.task).id,
    eventType: 'CHECKLIST_BRANCHED',
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    metadata: { childTaskId: childTaskEntity.id },
  };
  return {
    taskId: childTaskEntity.id,
    activities: [activity],
    checklistEntries,
  };
}

/** No retry receipt or scheduling here: the enclosing submission owns both. */
export async function createChecklistBranch(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  actorUserId: string,
  branchChecklistEntryDto: BranchChecklistEntryDto,
) {
  return persistChecklistBranch(
    manager,
    projectId,
    entryId,
    actorUserId,
    branchChecklistEntryDto,
    await loadChecklistBranch(manager, projectId, entryId, actorUserId),
  );
}
