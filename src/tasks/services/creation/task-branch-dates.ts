import { assertBranchDates } from '../../rules/validate-branch-dates.js';
import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { queryRows } from '../../../database/query.js';

export async function readBranchDateWindow(
  manager: EntityManager,
  projectId: string,
  sourceId?: string,
  taskId?: string,
) {
  const rows = await queryRows<{ start: string | null; finish: string | null }>(
    manager,
    `
    select coalesce(t.manual_start_date,r.early_start_date)::text as start,
           coalesce(t.manual_finish_date,r.early_finish_date)::text as finish
    from checklists_uuid_rows c join tasks_uuid_rows t on t.id=c.task_id
    join projects_uuid_rows p on p.id=t.project_id
    left join schedule_results_uuid_rows r on r.run_id=p.current_schedule_run_id and r.task_id=t.id
    where c.project_id=$1 and (($2::uuid is not null and c.id=$2) or ($3::uuid is not null and c.linked_child_task_id=$3))`,
    [projectId, sourceId ?? null, taskId ?? null],
  );
  return rows[0];
}

/** Validate against parent bounds before the new run can enlarge its envelope. */
export async function assertProjectBranchDates(
  manager: EntityManager,
  projectId: string,
  results: readonly { id: string; earlyStart: string; earlyFinish: string }[],
): Promise<void> {
  const branches = await queryRows<{
    id: string;
    source: string;
    manual_start: string | null;
    manual_finish: string | null;
    earliest: string | null;
  }>(
    manager,
    `select t.id,c.id as source,t.manual_start_date::text as manual_start,t.manual_finish_date::text as manual_finish,t.earliest_start_date::text as earliest from checklists_uuid_rows c join tasks_uuid_rows t on t.id=c.linked_child_task_id where c.project_id=$1 and t.deleted_at is null and c.deleted_at is null`,
    [projectId],
  );
  for (const branch of branches) {
    const window = requireFound(
      await readBranchDateWindow(manager, projectId, branch.source),
    );
    const result = requireFound(
      results.find((result) => result.id === branch.id),
    );
    assertBranchDates(
      [
        result.earlyStart,
        result.earlyFinish,
        branch.manual_start,
        branch.manual_finish,
        branch.earliest,
      ],
      window,
    );
  }
}
