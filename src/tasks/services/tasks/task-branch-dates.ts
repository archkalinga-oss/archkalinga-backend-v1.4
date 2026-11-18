import { type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { assertBranchDates } from '../../rules/scheduling/validate-branch-dates.js';

/** Validate explicit parent constraints in the same transaction as the new run. */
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
    .innerJoin('source.task', 'parent')
    .addSelect([
      'child.pkid',
      'child.id',
      'child.manualStartDate',
      'child.manualFinishDate',
      'child.earliestStartDate',
      'parent.pkid',
      'parent.id',
      'parent.manualStartDate',
      'parent.manualFinishDate',
    ])
    .where('source.deletedAt IS NULL')
    .getMany();
  const resultsById = new Map(results.map((result) => [result.id, result]));
  for (const source of branches) {
    const child = requireFound(source.linkedChildTask);
    const parent = requireFound(source.task);
    const window = {
      start: parent.manualStartDate,
      finish: parent.manualFinishDate,
    };
    const result = requireFound(resultsById.get(child.id));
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
