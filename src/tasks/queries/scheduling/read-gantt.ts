import type { EntityManager } from 'typeorm';
import { queryRows } from '../../../database/query.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { requireProjectAccess, hasPermission } from '../shared/access.js';
import type { ScheduleInput } from '../../interfaces/schedule-input.js';
import type { GanttResultRow } from '../../interfaces/gantt-result-row.js';
import type { ScheduleGanttDto } from '../../dtos/scheduling/schedule-planning.dto.js';

export async function readGantt(
  manager: EntityManager,
  projectId: string,
  userId: string,
  query: ScheduleGanttDto,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const project = requireFound(
    (
      await queryRows<{ current_schedule_run_id: string | null }>(
        manager,
        'select current_schedule_run_id from projects_uuid_rows where id=$1',
        [projectId],
      )
    )[0],
  );
  const runId = query.runId ?? project.current_schedule_run_id;
  if (!runId)
    return { runId: null, items: [], dependencies: [], hasMore: false };
  const run = requireFound(
    (
      await queryRows<{
        algorithm_version: string;
        input_snapshot: ScheduleInput;
      }>(
        manager,
        'select algorithm_version,input_snapshot from task_schedule_calculation_runs_uuid_rows where id=$1 and project_id=$2',
        [runId, projectId],
      )
    )[0],
  );
  const rows = await queryRows<GanttResultRow>(
    manager,
    `select r.*,r.early_start_date::text as early_start_date,r.early_finish_date::text as early_finish_date,r.late_start_date::text as late_start_date,r.late_finish_date::text as late_finish_date,t.title task_title,c.title checklist_title from schedule_results_uuid_rows r
 left join checklists_uuid_rows c on c.id=r.checklist_entry_id join tasks_uuid_rows t on t.id=coalesce(r.task_id,c.task_id)
 where r.project_id=$1 and r.run_id=$2 and t.deleted_at is null and (r.checklist_entry_id is null or c.deleted_at is null)
 and ($4::boolean or exists(select 1 from task_assignees_uuid_rows a where a.status='ACCEPTED' and a.task_id=t.id and a.user_id=$3) or exists(
 with recursive ancestry as (select z.id,z.parent_task_id,z.reportee_user_id,array[z.id] path from tasks_uuid_rows z where z.id=t.id
 union all select p.id,p.parent_task_id,p.reportee_user_id,a.path||p.id from tasks_uuid_rows p join ancestry a on p.id=a.parent_task_id
 where p.project_id=$1 and p.deleted_at is null and not p.id=any(a.path) and cardinality(a.path)<2000)
 select 1 from ancestry where reportee_user_id=$3)) order by r.early_start_date,coalesce(r.task_id,r.checklist_entry_id) limit 2001`,
    [
      projectId,
      runId,
      userId,
      hasPermission(access.permissions, 'tasks.read_all'),
    ],
  );
  if (rows.length > 2000) throw new DomainError('WORK_GRAPH_LIMIT', 422);
  const filtered = rows.filter((row) =>
    query.kind === 'task'
      ? row.task_id !== null
      : query.kind === 'checklist'
        ? row.checklist_entry_id !== null
        : true,
  );
  const page = filtered.slice(query.offset, query.offset + query.limit);
  const visibleIds = new Set(
    rows.map((row) => row.task_id ?? row.checklist_entry_id),
  );
  if (
    !Array.isArray(run.input_snapshot.items) ||
    !Array.isArray(run.input_snapshot.dependencies)
  )
    throw new DomainError('INVALID_SCHEDULE_SNAPSHOT');
  const inputs = new Map(
    run.input_snapshot.items.map((item) => [item.id, item]),
  );
  const items = page.map((row) => {
    const id = requireFound(row.task_id ?? row.checklist_entry_id);
    const input = requireFound(inputs.get(id));
    return {
      id,
      kind: input.kind,
      currentTitle: row.checklist_title ?? row.task_title,
      parentTaskId:
        input.parentTaskId && visibleIds.has(input.parentTaskId)
          ? input.parentTaskId
          : null,
      branchedToTaskId:
        input.branchedToTaskId && visibleIds.has(input.branchedToTaskId)
          ? input.branchedToTaskId
          : null,
      earlyStart: row.early_start_date,
      earlyFinish: row.early_finish_date,
      lateStart: row.late_start_date,
      lateFinish: row.late_finish_date,
      totalFloatDays: Number(row.total_float),
      freeFloatDays: Number(row.free_float),
      critical: row.critical,
    };
  });
  return {
    runId,
    algorithmVersion: run.algorithm_version,
    items,
    dependencies: run.input_snapshot.dependencies.filter(
      (edge) =>
        visibleIds.has(edge.predecessorId) &&
        visibleIds.has(edge.successorId) &&
        page.some(
          (row) => (row.task_id ?? row.checklist_entry_id) === edge.successorId,
        ),
    ),
    hasMore: filtered.length > query.offset + query.limit,
    nextOffset:
      filtered.length > query.offset + query.limit
        ? query.offset + query.limit
        : null,
  };
}
