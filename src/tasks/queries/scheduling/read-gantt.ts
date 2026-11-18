import { scheduleCalendarSummary } from './schedule-calendar-summary.js';
import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type { ScheduleGanttDto } from '../../dtos/scheduling/schedule-planning.dto.js';
import { TaskScheduleCalculationRun } from '../../entities/task-schedule-calculation-run.entity.js';
import type { IScheduleCalculationInput } from '../../interfaces/schedule-calculation-input.interface.js';
import { hasPermission, requireProjectAccess } from '../shared/access.js';
import { loadGanttRows } from './load-gantt-rows.js';

export async function readGantt(
  manager: EntityManager,
  projectId: string,
  userId: string,
  query: ScheduleGanttDto,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  const project = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      relations: { currentScheduleRun: true },
      select: { currentScheduleRun: { pkid: true, id: true } },
    }),
  );
  const runId = query.runId ?? project.currentScheduleRun?.id;
  if (!runId)
    return {
      runId: null,
      status: 'NOT_CALCULATED',
      calendar: null,
      titleSource: 'CURRENT',
      items: [],
      dependencies: [],
      hasMore: false,
      nextOffset: null,
    };
  const run = requireFound(
    await manager
      .createQueryBuilder(TaskScheduleCalculationRun, 'run')
      .innerJoin('run.project', 'project', 'project.id = :projectId', {
        projectId,
      })
      .select('run.algorithmVersion', 'algorithm_version')
      .addSelect('run.inputSnapshot', 'input_snapshot')
      .where('run.id = :runId', { runId })
      .getRawOne<{
        algorithm_version: string;
        input_snapshot: IScheduleCalculationInput;
      }>(),
  );
  const rows = await loadGanttRows(
    manager,
    projectId,
    runId,
    userId,
    hasPermission(access.permissions, 'tasks.read_all'),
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
    status: 'READY',
    titleSource: 'CURRENT',
    calendar: scheduleCalendarSummary(run.input_snapshot),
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
