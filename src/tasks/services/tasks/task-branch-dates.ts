import { type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { ScheduleResult } from '../../entities/schedule-result.entity.js';
import { assertBranchDates } from '../../rules/scheduling/validate-branch-dates.js';

export async function readBranchDateWindow(
  manager: EntityManager,
  projectId: string,
  sourceId?: string,
  taskId?: string,
) {
  if (!sourceId && !taskId) return undefined;
  const choices = [
    ...(sourceId ? [{ id: sourceId, project: { id: projectId } }] : []),
    ...(taskId
      ? [{ linkedChildTask: { id: taskId }, project: { id: projectId } }]
      : []),
  ];
  const source = await manager.findOne(Checklist, {
    where: choices,
    relations: { task: { project: { currentScheduleRun: true } } },
    select: {
      pkid: true,
      id: true,
      task: {
        pkid: true,
        id: true,
        manualStartDate: true,
        manualFinishDate: true,
        project: {
          pkid: true,
          id: true,
          currentScheduleRun: { pkid: true, id: true },
        },
      },
    },
  });
  if (!source) return undefined;
  const parent = requireFound(source.task);
  const runId = parent.project?.currentScheduleRun?.id;
  const result = runId
    ? await manager.findOne(ScheduleResult, {
        where: { run: { id: runId }, task: { id: parent.id } },
        select: { pkid: true, earlyStartDate: true, earlyFinishDate: true },
      })
    : null;
  return {
    start: parent.manualStartDate ?? result?.earlyStartDate ?? null,
    finish: parent.manualFinishDate ?? result?.earlyFinishDate ?? null,
  };
}

/** Validate against parent bounds before the new run can enlarge its envelope. */
export async function assertProjectBranchDates(
  manager: EntityManager,
  projectId: string,
  results: readonly { id: string; earlyStart: string; earlyFinish: string }[],
): Promise<void> {
  const branches = await manager
    .createQueryBuilder(Checklist, 'source')
    .innerJoin('source.project', 'project', 'project.id = :projectId', {
      projectId,
    })
    .innerJoin('source.linkedChildTask', 'child', 'child.deletedAt IS NULL')
    .addSelect([
      'child.id',
      'child.manualStartDate',
      'child.manualFinishDate',
      'child.earliestStartDate',
    ])
    .where('source.deletedAt IS NULL')
    .getMany();
  for (const source of branches) {
    const child = requireFound(source.linkedChildTask);
    const window = requireFound(
      await readBranchDateWindow(manager, projectId, source.id),
    );
    const result = requireFound(
      results.find((result) => result.id === child.id),
    );
    assertBranchDates(
      [
        result.earlyStart,
        result.earlyFinish,
        child.manualStartDate,
        child.manualFinishDate,
        child.earliestStartDate,
      ],
      window,
    );
  }
}
