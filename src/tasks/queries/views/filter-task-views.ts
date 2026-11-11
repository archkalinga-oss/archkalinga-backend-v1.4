import { IsNull, type EntityManager } from 'typeorm';
import type { Task } from '../../entities/task.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { TaskLabel } from '../../entities/task-label.entity.js';
import { ProjectMembership } from '../../../projects/entities/project-membership.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';
import type { loadProjectProgress } from '../tasks/calculate-project-progress.js';

export async function filterVisibleTasks(
  manager: EntityManager,
  projectId: string,
  tasks: Task[],
  progress: Awaited<ReturnType<typeof loadProjectProgress>>,
  input: ProjectViewDto,
  board: boolean,
) {
  let userId = input.assigneeUserId;
  if (input.assigneeMembershipId) {
    const membership = await manager.findOne(ProjectMembership, {
      relations: { user: true },
      select: { user: { id: true, pkid: true } },
      where: {
        id: input.assigneeMembershipId,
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
  const labeled = input.labelId
    ? new Set(
        (
          await manager.find(TaskLabel, {
            relations: { task: true },
            select: { task: { id: true, pkid: true } },
            where: { project: { id: projectId }, label: { id: input.labelId } },
          })
        ).map((row) => row.task!.id),
      )
    : undefined;
  const statusOwners =
    !board && input.statusId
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
                status: { id: input.statusId },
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
      (!input.taskTypeId || (task.taskType?.id ?? null) === input.taskTypeId) &&
      (!input.priorityId || (task.priority?.id ?? null) === input.priorityId) &&
      (!input.severityId || (task.severity?.id ?? null) === input.severityId) &&
      (board ||
        !input.stage ||
        progress.tasks.get(task.id)?.stage === input.stage) &&
      (!statusOwners || statusOwners.has(task.id)) &&
      (board ||
        !input.search ||
        task.title.toLowerCase().includes(input.search.toLowerCase())),
  );
  const direction = input.sortOrder === 'asc' ? 1 : -1;
  return filtered.sort(
    (a, b) =>
      direction *
        (input.sortBy === 'title'
          ? a.title.localeCompare(b.title)
          : input.sortBy === 'createdAt'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : a.rank - b.rank) || a.id.localeCompare(b.id),
  );
}
