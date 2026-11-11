import { In, type EntityManager } from 'typeorm';
import type { Task } from '../../entities/task.entity.js';
import { TaskAssignee } from '../../entities/task-assignee.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { queryRows } from '../../../database/query.js';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { loadProjectProgress } from '../tasks/calculate-project-progress.js';

export async function treeItems(
  manager: EntityManager,
  projectId: string,
  visible: Task[],
  page: Task[],
  progress: Awaited<ReturnType<typeof loadProjectProgress>>,
) {
  if (!page.length) return [];
  const ids = page.map((task) => task.id);
  const assignments = await manager.find(TaskAssignee, {
    select: { user: { id: true, pkid: true }, task: { id: true, pkid: true } },
    relations: { user: true, task: true },
    where: {
      status: 'ACCEPTED',
      project: { id: projectId },
      task: { id: In(ids) },
    },
  });
  assignments.sort((a, b) => a.user!.id.localeCompare(b.user!.id));
  const userIds = [
    ...new Set([
      ...page.map((task) => task.reportee!.id),
      ...assignments.map((row) => row.user!.id),
    ]),
  ];
  const people = await manager.find(User, {
    where: { id: In(userIds) },
    select: { id: true, displayName: true },
  });
  const project = requireFound(
    await manager.findOne(Project, {
      relations: { currentScheduleRun: true },
      select: { currentScheduleRun: { id: true, pkid: true } },
      where: { id: projectId },
    }),
  );
  const dates =
    (project.currentScheduleRun?.id ?? null)
      ? await queryRows<{ taskId: string; startDate: string; endDate: string }>(
          manager,
          `select task_id as "taskId",early_start_date as "startDate",early_finish_date as "endDate" from schedule_results_uuid_rows where project_id=$1 and run_id=$2 and task_id=any($3::uuid[])`,
          [projectId, project.currentScheduleRun?.id ?? null, ids],
        )
      : [];
  return page.map((task) => {
    const parent = visible.find(
      (candidate) => candidate.id === (task.parentTask?.id ?? null),
    );
    const output = dates.find((row) => row.taskId === task.id);
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      parent: parent ? { id: parent.id, title: parent.title } : null,
      assignees: assignments
        .filter((row) => row.task!.id === task.id)
        .map((row) =>
          publicPerson(
            requireFound(people.find((person) => person.id === row.user!.id)),
          ),
        ),
      reportee: publicPerson(
        requireFound(people.find((person) => person.id === task.reportee!.id)),
      ),
      startDate: output?.startDate ?? task.manualStartDate,
      endDate: output?.endDate ?? task.manualFinishDate,
      rank: task.rank,
      ...progress.tasks.get(task.id),
    };
  });
}

function publicPerson(user: Pick<User, 'id' | 'displayName'>) {
  return { id: user.id, displayName: user.displayName };
}
