import { requireFound } from '../../../common/errors/domain-error.js';
import type { ScheduleResult } from '../../entities/schedule-result.entity.js';

/** UUID projection retains existing saved-result response names and numeric precision. */
export function scheduleResultFields(scheduleResultEntity: ScheduleResult) {
  return {
    id: scheduleResultEntity.id,
    project_id: requireFound(scheduleResultEntity.project).id,
    run_id: requireFound(scheduleResultEntity.run).id,
    task_id: scheduleResultEntity.task?.id ?? null,
    checklist_entry_id: scheduleResultEntity.checklistEntry?.id ?? null,
    early_start_date: scheduleResultEntity.earlyStartDate,
    early_finish_date: scheduleResultEntity.earlyFinishDate,
    late_start_date: scheduleResultEntity.lateStartDate,
    late_finish_date: scheduleResultEntity.lateFinishDate,
    early_start_offset: scheduleResultEntity.earlyStartOffset,
    early_finish_offset: scheduleResultEntity.earlyFinishOffset,
    late_start_offset: scheduleResultEntity.lateStartOffset,
    late_finish_offset: scheduleResultEntity.lateFinishOffset,
    total_float: scheduleResultEntity.totalFloat,
    free_float: scheduleResultEntity.freeFloat,
    critical: scheduleResultEntity.critical,
    explanation: scheduleResultEntity.explanation,
    created_at: scheduleResultEntity.createdAt,
  };
}

export const scheduleResultRelations = {
  relations: { project: true, run: true, task: true, checklistEntry: true },
  select: {
    project: { pkid: true, id: true },
    run: { pkid: true, id: true },
    task: { pkid: true, id: true },
    checklistEntry: { pkid: true, id: true },
  },
} as const;
