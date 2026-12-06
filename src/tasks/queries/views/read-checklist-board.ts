import { In, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import type { Task } from '../../entities/task.entity.js';
import type { IProjectProgress } from '../../interfaces/project-progress.interface.js';
import { boardCapabilities } from '../../rules/checklists/board-capabilities.js';
import { checklistStage } from '../../rules/checklists/checklist-stage.js';
import { publicChecklistEntryFields } from '../checklists/public-checklist-entry-fields.js';
import { executionAdvisories } from '../scheduling/execution-advisories.js';
import { loadChecklistBoardPage } from './load-checklist-board-page.js';

export async function checklistBoard(
  manager: EntityManager,
  projectId: string,
  userId: string,
  visible: Task[],
  progress: IProjectProgress,
  projectViewDto: ProjectViewDto,
) {
  const [page, total] = await loadChecklistBoardPage(
    manager,
    projectId,
    visible.map((task) => task.id),
    projectViewDto,
  );
  const pagination = {
    cardKind: 'CHECKLIST' as const,
    total,
    hasMore: projectViewDto.offset + projectViewDto.limit < total,
    nextOffset:
      projectViewDto.offset + projectViewDto.limit < total
        ? projectViewDto.offset + projectViewDto.limit
        : null,
  };
  if (!page.length) return { ...pagination, items: [] };
  const assignments = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: {
      status: 'ACCEPTED',
      project: { id: projectId },
      task: { id: In([...new Set(page.map((entry) => entry.task!.id))]) },
    },
  });
  const memberships = await manager.find(ProjectMembership, {
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
    where: { project: { id: projectId } },
  });
  const submissions = page.length
    ? await manager.find(ChecklistSubmission, {
        relations: { checklistEntry: true },
        select: { checklistEntry: { id: true, pkid: true } },
        where: {
          checklistEntry: { id: In(page.map((entry) => entry.id)) },
        },
      })
    : [];
  const advisories = await executionAdvisories(manager, projectId, progress);
  return {
    ...pagination,
    items: page.map((entry) => {
      const task = visible.find((task) => task.id === entry.task!.id)!;
      const attempts = submissions.filter(
        (submission) => submission.checklistEntry!.id === entry.id,
      );
      const assigneeUserIds = assignments
        .filter((row) => row.task!.id === task.id)
        .map((row) => row.user!.id);
      return {
        ...publicChecklistEntryFields(entry),
        cardKind: 'CHECKLIST',
        task: {
          id: task.id,
          title: task.title,
          reporteeMembershipId:
            memberships.find((member) => member.user!.id === task.reportee!.id)
              ?.id ?? null,
          reporteeUserId: task.reportee!.id,
          assigneeUserIds,
          assigneeMembershipIds: assigneeUserIds.flatMap(
            (id) =>
              memberships.find((member) => member.user!.id === id)?.id ?? [],
          ),
        },
        advisories: advisories.get(entry.id) ?? [],
        capabilities: boardCapabilities(
          {
            stage: requireFound(checklistStage(entry.effectiveStage)),
            isBranched: false,
            hasPendingAttempt: attempts.some(
              (attempt) => attempt.outcome === 'PENDING',
            ),
            hasAcceptedAttempt: attempts.some(
              (attempt) => attempt.outcome === 'ACCEPTED',
            ),
          },
          {
            activeMember: true,
            isAssignee: assigneeUserIds.includes(userId),
            isReportee: task.reportee!.id === userId,
          },
        ),
      };
    }),
  };
}
