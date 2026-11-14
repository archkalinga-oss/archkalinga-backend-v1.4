import type { EntityManager } from 'typeorm';
import { In, IsNull } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import { checklistEntryResponseRelations } from '../checklists/public-checklist-entry-fields.js';
import { executionAdvisories } from '../scheduling/execution-advisories.js';
import { requireTaskAccess } from '../shared/access.js';
import { taskWithPublicRelations } from '../shared/task-entities.js';
import { loadProjectProgress } from './calculate-project-progress.js';

import type { ITaskDetailsReadData } from '../../interfaces/task-details-read-data.interface.js';
import { visibleTasks } from './visible-tasks.js';

export async function loadTaskDetails(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
): Promise<ITaskDetailsReadData> {
  const taskAccess = await requireTaskAccess(
    manager,
    projectId,
    taskId,
    userId,
  );
  const taskEntity = requireFound(
    await taskWithPublicRelations(manager)
      .where(
        'task.id=:taskId and project.id=:projectId and task.deletedAt is null',
        { taskId, projectId },
      )
      .getOne(),
  );
  const projectProgress = await loadProjectProgress(manager, projectId);
  const visibleTaskEntities = await visibleTasks(manager, projectId, userId);
  const checklistEntities = await manager.find(Checklist, {
    ...checklistEntryResponseRelations,
    where: { task: { id: taskId }, deletedAt: IsNull() },
    order: { rank: 'ASC', id: 'ASC' },
  });
  const checklistAttemptRows = (
    await manager.find(ChecklistSubmission, {
      where: { checklistEntry: { task: { id: taskId } } },
      relations: { checklistEntry: true },
      select: {
        pkid: true,
        outcome: true,
        checklistEntry: { pkid: true, id: true },
      },
    })
  ).map((row) => ({
    checklist_entry_id: requireFound(row.checklistEntry).id,
    outcome: row.outcome,
  }));
  const projectMembershipRows = (
    await manager.find(ProjectMembership, {
      where: { project: { id: projectId } },
      relations: { user: true },
      select: { pkid: true, id: true, user: { pkid: true, id: true } },
    })
  ).map((row) => ({ id: row.id, user_id: requireFound(row.user).id }));
  const assignmentEntities = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: { task: { id: taskId }, status: In(['PENDING', 'ACCEPTED']) },
  });
  const advisories = await executionAdvisories(
    manager,
    projectId,
    projectProgress,
  );
  const labelIds = (
    await manager.find(TaskLabel, {
      where: { task: { id: taskId } },
      relations: { label: true },
      select: { label: { pkid: true, id: true } },
    })
  ).map((row) => requireFound(row.label).id);
  return {
    taskAccess,
    taskEntity,
    projectProgress,
    visibleTaskEntities,
    checklistEntities,
    checklistAttemptRows,
    projectMembershipRows,
    assignmentEntities,
    advisories,
    labelIds,
  };
}
