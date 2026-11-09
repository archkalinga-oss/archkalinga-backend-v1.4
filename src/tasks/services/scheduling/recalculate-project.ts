import { assertProjectBranchDates } from '../creation/task-branch-dates.js';
import type { EntityManager } from 'typeorm';
import { DomainError } from '../../../common/errors/domain-error.js';
import { lockProject, queryRows } from '../../../database/query.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { loadScheduleInput } from '../../queries/scheduling/load-schedule-input.js';
import { calculateSchedule } from '../../rules/calculate-schedule.js';
import { createWorkingCalendar } from '../../rules/calendar.js';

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
  let result: ReturnType<typeof calculateSchedule>;
  try {
    result = calculateSchedule(input);
  } catch (error) {
    if (error instanceof DomainError)
      throw new DomainError(error.code, error.status);
    throw error;
  }
  if (performance.now() - started > 2000)
    throw new DomainError('SCHEDULE_CALCULATION_TIME_LIMIT', 422);
  await assertProjectBranchDates(manager, projectId, result.items);
  const calendar = createWorkingCalendar(input.calendar, input.startDate);
  const [run] = await queryRows<{ id: string; pkid: number }>(
    manager,
    `insert into task_schedule_calculation_runs(project_pkid,actor_user_pkid,trigger,input_revision,algorithm_version,status,input_snapshot,summary,finished_at) values((select pkid from projects where id=$1),(select pkid from users where id=$2),$3,$4,$5,'SUCCEEDED',$6::jsonb,$7::jsonb,now()) returning id,pkid`,
    [
      projectId,
      userId,
      trigger,
      revision + 1,
      result.algorithmVersion,
      JSON.stringify({
        ...input,
        provenance: { trigger },
        manualOverrides: input.items
          .filter((item) => item.manualStart || item.manualFinish)
          .map((item) => ({
            id: item.id,
            kind: item.kind,
            manualStart: item.manualStart ?? null,
            manualFinish: item.manualFinish ?? null,
          })),
      }),
      JSON.stringify({
        projectFinish: result.projectFinish,
        itemCount: result.items.length,
      }),
    ],
  );
  if (!run) throw new Error('Schedule run insert failed');
  for (const item of result.items)
    await manager.query(
      `insert into schedule_results(project_pkid,run_pkid,task_pkid,checklist_entry_pkid,early_start_date,early_finish_date,late_start_date,late_finish_date,early_start_offset,early_finish_offset,late_start_offset,late_finish_offset,total_float,free_float,critical,explanation) values((select pkid from projects where id=$1),(select pkid from task_schedule_calculation_runs where id=$2),(select pkid from tasks where id=$3),(select pkid from checklists where id=$4),$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb)`,
      [
        projectId,
        run.id,
        item.kind === 'task' ? item.id : null,
        item.kind === 'checklist' ? item.id : null,
        item.earlyStart,
        item.earlyFinish,
        item.lateStart,
        item.lateFinish,
        String(calendar.indexOf(item.earlyStart)),
        String(calendar.indexOf(item.earlyFinish)),
        String(calendar.indexOf(item.lateStart)),
        String(calendar.indexOf(item.lateFinish)),
        String(item.totalFloatDays),
        String(item.freeFloatDays),
        item.critical,
        JSON.stringify({
          drivingDependencyIds: item.drivingDependencyIds,
          warnings: item.warnings,
        }),
      ],
    );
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
