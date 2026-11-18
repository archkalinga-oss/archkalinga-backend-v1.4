import { authorizedScheduleError } from './schedule-calculation-error.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { lockProject } from '../../../database/query.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { IScheduleCalculationResult } from '../../interfaces/schedule-calculation-result.interface.js';
import { loadScheduleInput } from '../../queries/scheduling/load-schedule-input.js';
import { calculateSchedule } from '../../rules/scheduling/calculate-schedule.js';
import { assertProjectBranchDates } from '../tasks/task-branch-dates.js';
import {
  saveScheduleResults,
  saveScheduleRun,
} from './save-schedule-results.js';

/** Input mutations and successful immutable results use the caller's single transaction. */
export async function recalculateProject(
  manager: EntityManager,
  projectId: string,
  userId: string,
  trigger: string,
) {
  await lockProject(manager, projectId);
  const { input, revision } = await loadScheduleInput(manager, projectId);
  const started = performance.now();
  let result: IScheduleCalculationResult;
  try {
    result = calculateSchedule(input);
  } catch (error) {
    return authorizedScheduleError(manager, projectId, userId, input, error);
  }
  if (performance.now() - started > 2000)
    throw new DomainError('SCHEDULE_CALCULATION_TIME_LIMIT', 422);
  await assertProjectBranchDates(manager, projectId, result.items);
  const run = await saveScheduleRun(
    manager,
    projectId,
    userId,
    trigger,
    revision,
    input,
    result,
  );
  await saveScheduleResults(manager, projectId, run, input, result);
  await manager.update(
    Project,
    { id: projectId },
    {
      scheduleInputRevision: revision + 1,
      currentScheduleRun: { pkid: run.pkid },
      revision: () => 'revision + 1',
      updatedAt: new Date(),
    },
  );
  return { runId: run.id, inputRevision: revision + 1 };
}
