import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type {
  AddChecklistEntryDto,
  AssignTaskDto,
  ChangeTaskReporteeDto,
  UpdateTaskDto,
} from '../../dtos/tasks/task-mutation.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { Task } from '../../entities/task.entity.js';
import { requireActiveProjectUsers } from '../../queries/shared/access.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { resolveMemberships } from '../../queries/shared/resolve-memberships.js';
import { resolveTaskAssignees } from '../../queries/shared/resolve-task-assignees.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { recalculateProject } from '../scheduling/recalculate-project.js';
import { saveAssignmentRequests } from './save-assignment-requests.js';

export async function replaceTaskAssignments(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  assignTaskDto: AssignTaskDto,
) {
  if (
    assignTaskDto.assigneeUserIds === undefined &&
    assignTaskDto.assigneeMembershipIds === undefined
  )
    throw new DomainError('ASSIGNEE_SELECTION_REQUIRED', 400);
  const assigneeUserIds = await resolveTaskAssignees(
    manager,
    projectId,
    assignTaskDto,
  );
  await saveAssignmentRequests(
    manager,
    projectId,
    taskId,
    actorUserId,
    assigneeUserIds,
  );
}

export async function changeTaskReportee(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  changeTaskReporteeDto: ChangeTaskReporteeDto,
) {
  const [reporteeUserId] = await resolveMemberships(manager, projectId, [
    changeTaskReporteeDto.membershipId,
  ]);
  if (!reporteeUserId)
    throw new DomainError('ACTIVE_PROJECT_MEMBER_REQUIRED', 400);
  await requireActiveProjectUsers(manager, projectId, [reporteeUserId]);
  const reporteeUserEntity = requireFound(
    await manager.findOne(User, {
      select: { id: true, pkid: true },
      where: { id: reporteeUserId },
    }),
  );
  await manager.update(
    Task,
    { id: taskId },
    { reportee: { pkid: reporteeUserEntity.pkid } },
  );
}

export async function updateTaskDetails(
  manager: EntityManager,
  taskId: string,
  updateTaskDto: UpdateTaskDto,
) {
  if (updateTaskDto.title == null && updateTaskDto.description === undefined)
    return;
  await manager
    .createQueryBuilder()
    .update(Task)
    .set({
      title: updateTaskDto.title ?? undefined,
      ...(updateTaskDto.description === undefined
        ? {}
        : { description: () => 'CAST(:description AS jsonb)' }),
    })
    .where({ id: taskId })
    .setParameters({ description: JSON.stringify(updateTaskDto.description) })
    .execute();
}

export async function addTaskChecklistEntry(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  actorUserId: string,
  addChecklistEntryDto: AddChecklistEntryDto,
) {
  await assertOpenParent(manager, projectId, taskId);
  const todoStatusEntity = requireFound(
    await manager.findOneBy(ProjectStatus, {
      project: { id: projectId },
      canonical: true,
      stage: 'TODO',
    }),
  );
  const projectEntity = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const taskEntity = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const checklistEntity = new Checklist();
  checklistEntity.project = projectEntity;
  checklistEntity.task = taskEntity;
  checklistEntity.title = addChecklistEntryDto.title;
  checklistEntity.description = addChecklistEntryDto.description;
  checklistEntity.status = todoStatusEntity;
  checklistEntity.effectiveStage = 'TODO';
  const createdChecklistEntity = await manager.save(checklistEntity);
  await recalculateProject(manager, projectId, actorUserId, 'CHECKLIST_ADDED');

  return {
    itemId: createdChecklistEntity.id,
    revision: createdChecklistEntity.revision,
  };
}
