import { saveTaskWizardDetails } from './save-task-wizard-details.js';
import { In, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { requestHash } from '../../../common/request-deduplication/request-hash.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import { requireTaskAccess } from '../../queries/shared/access.js';
import { branchChecklistEntry } from '../structure/branch-checklist-entry.js';
import { writeSubmissionTask } from './write-submission-task.js';

export async function createSubmissionTask(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: TaskSubmissionDto,
): Promise<string> {
  const internalKey = `task-submission:${requestHash({ actorId: userId, idempotencyKey: input.idempotencyKey })}`;
  let taskId: string;
  if (input.branchFrom) {
    const branched = await branchChecklistEntry(
      manager,
      projectId,
      input.branchFrom.checklistItemId,
      userId,
      {
        expectedRevision: input.branchFrom.expectedRevision,
        idempotencyKey: internalKey,
        title: input.task.title,
        assigneeMembershipIds: input.task.assigneeMembershipIds,
        assigneeUserIds: input.task.assigneeUserIds,
        checklist: input.checklists.map((entry) => ({
          title: entry.title,
        })),
      },
      { recalculate: false },
    );
    if (typeof branched.childTaskId !== 'string')
      throw new Error('Invalid child task result');
    taskId = branched.childTaskId;
  } else
    taskId = (
      await writeSubmissionTask(
        manager,
        projectId,
        userId,
        {
          title: input.task.title,
          description: input.task.description,
          parentTaskId: input.task.parentTaskId,
          assigneeMembershipIds: input.task.assigneeMembershipIds,
          assigneeUserIds: input.task.assigneeUserIds,
          checklist: input.checklists.map(({ title, description }) => ({
            title,
            description,
          })),
          idempotencyKey: internalKey,
        },
        { recalculate: false },
      )
    ).taskId;

  await saveTaskWizardDetails(
    manager,
    projectId,
    taskId,
    {
      ...input.task,
      reporteeMembershipId: undefined,
    },
    userId,
  );
  return taskId;
}

export async function saveSubmissionSchedulingInputs(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  input: TaskSubmissionDto,
) {
  const entries = await manager.find(Checklist, {
    where: { task: { id: taskId }, project: { id: projectId } },
    order: { rank: 'ASC', id: 'ASC' },
  });
  const entryIds = new Map<string, string>();
  for (const [rank, entryInput] of input.checklists.entries()) {
    const entry = requireFound(entries[rank]);
    entryIds.set(entryInput.localId, entry.id);
    await manager.update(
      Checklist,
      { id: entry.id },
      {
        description: entryInput.description,
        durationDays: String(entryInput.durationDays ?? 1),
        earliestStartDate: entryInput.earliestStartDate,
        manualStartDate: entryInput.manualStartDate,
        manualFinishDate: entryInput.manualFinishDate,
      },
    );
  }
  await manager.query(
    'update tasks set description=case when $7 then $2::jsonb else description end,duration_days=coalesce($3,duration_days),earliest_start_date=coalesce($4,earliest_start_date),manual_start_date=coalesce($5,manual_start_date),manual_finish_date=coalesce($6,manual_finish_date) where id=$1',
    [
      taskId,
      JSON.stringify(input.task.description),
      input.task.durationDays === undefined
        ? null
        : String(input.task.durationDays),
      input.task.earliestStartDate ?? null,
      input.task.manualStartDate ?? null,
      input.task.manualFinishDate ?? null,
      input.branchFrom !== undefined,
    ],
  );

  return { entries, entryIds };
}

export async function linkSubmissionDependencies(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: TaskSubmissionDto,
  entryIds: Map<string, string>,
): Promise<void> {
  if (!input.dependencies.length && !input.taskDependencies.length) return;
  for (const edge of input.taskDependencies)
    await requireTaskAccess(manager, projectId, edge.predecessorTaskId, userId);
  const project = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const checklistIds = input.dependencies.flatMap((edge) => [
    requireFound(entryIds.get(edge.predecessor)),
    requireFound(entryIds.get(edge.successor)),
  ]);
  const entries = checklistIds.length
    ? await manager.find(Checklist, {
        select: { id: true, pkid: true },
        where: {
          id: In([...new Set(checklistIds)]),
          project: { pkid: project.pkid },
        },
      })
    : [];
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const taskIds = input.taskDependencies.map((edge) => edge.predecessorTaskId);
  const tasks = taskIds.length
    ? await manager.find(Task, {
        select: { id: true, pkid: true },
        where: {
          id: In([...new Set([...taskIds, taskId])]),
          project: { pkid: project.pkid },
        },
      })
    : [];
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  for (const edge of input.dependencies)
    await manager.insert(ChecklistDependency, {
      project: { pkid: project.pkid },
      predecessor: {
        pkid: requireFound(
          entriesById.get(requireFound(entryIds.get(edge.predecessor))),
        ).pkid,
      },
      successor: {
        pkid: requireFound(
          entriesById.get(requireFound(entryIds.get(edge.successor))),
        ).pkid,
      },
      type: edge.type,
      lagDays: String(edge.lagDays),
    });
  for (const edge of input.taskDependencies)
    await manager.insert(TaskDependency, {
      project: { pkid: project.pkid },
      predecessor: {
        pkid: requireFound(tasksById.get(edge.predecessorTaskId)).pkid,
      },
      successor: { pkid: requireFound(tasksById.get(taskId)).pkid },
      type: edge.type,
      lagDays: String(edge.lagDays),
    });
}
