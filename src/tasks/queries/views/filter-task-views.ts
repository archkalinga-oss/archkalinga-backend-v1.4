import { IsNull, type EntityManager } from 'typeorm';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import type { Task } from '../../entities/task.entity.js';
import type { IProjectProgress } from '../../interfaces/project-progress.interface.js';

export async function filterVisibleTasks(
  manager: EntityManager,
  projectId: string,
  tasks: Task[],
  progress: IProjectProgress,
  projectViewDto: ProjectViewDto,
  board: boolean,
) {
  let userId = projectViewDto.assigneeUserId;
  if (projectViewDto.assigneeMembershipId) {
    const membership = await manager.findOne(ProjectMembership, {
      relations: { user: true },
      select: { user: { id: true, pkid: true } },
      where: {
        id: projectViewDto.assigneeMembershipId,
        project: { id: projectId },
      },
    });
    if (!membership) return [];
    userId = membership.user!.id;
  }
  const assigned = userId
    ? new Set(
        (
          await manager.find(TaskAssignee, {
            relations: { task: true },
            select: { task: { id: true, pkid: true } },
            where: {
              status: 'ACCEPTED',
              project: { id: projectId },
              user: { id: userId },
            },
          })
        ).map((row) => row.task!.id),
      )
    : undefined;
  const labeled = projectViewDto.labelId
    ? new Set(
        (
          await manager.find(TaskLabel, {
            relations: { task: true },
            select: { task: { id: true, pkid: true } },
            where: {
              project: { id: projectId },
              label: { id: projectViewDto.labelId },
            },
          })
        ).map((row) => row.task!.id),
      )
    : undefined;
  const statusOwners =
    !board && projectViewDto.statusId
      ? new Set(
          (
            await manager.find(Checklist, {
              relations: { linkedChildTask: true, task: true },
              select: {
                linkedChildTask: { id: true, pkid: true },
                task: { id: true, pkid: true },
              },
              where: {
                project: { id: projectId },
                status: { id: projectViewDto.statusId },
                deletedAt: IsNull(),
              },
            })
          )
            .filter((entry) => !(entry.linkedChildTask?.id ?? null))
            .map((entry) => entry.task!.id),
        )
      : undefined;
  const filtered = tasks.filter(
    (task) =>
      (!assigned || assigned.has(task.id)) &&
      (!labeled || labeled.has(task.id)) &&
      (!projectViewDto.taskTypeId ||
        (task.taskType?.id ?? null) === projectViewDto.taskTypeId) &&
      (!projectViewDto.priorityId ||
        (task.priority?.id ?? null) === projectViewDto.priorityId) &&
      (!projectViewDto.severityId ||
        (task.severity?.id ?? null) === projectViewDto.severityId) &&
      (board ||
        !projectViewDto.stage ||
        progress.tasks.get(task.id)?.stage === projectViewDto.stage) &&
      (!statusOwners || statusOwners.has(task.id)) &&
      (board ||
        !projectViewDto.search ||
        task.title.toLowerCase().includes(projectViewDto.search.toLowerCase())),
  );
  const direction = projectViewDto.sortOrder === 'asc' ? 1 : -1;
  return filtered.sort(
    (a, b) =>
      direction *
        (projectViewDto.sortBy === 'title'
          ? a.title.localeCompare(b.title)
          : projectViewDto.sortBy === 'createdAt'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : a.rank - b.rank) || a.id.localeCompare(b.id),
  );
}
