import { DomainError } from '../../../common/errors/domain-error.js';
import type {
  IScheduleCalculationInput,
  IScheduledWorkItem,
  IScheduleTarget,
} from './types.js';

import type { IScheduleCalculationContext } from '../../interfaces/schedule-calculation-context.interface.js';
import type { IScheduleTiming } from '../../interfaces/schedule-timing.interface.js';
import { get } from './schedule-calculation-maps.js';

export function buildScheduleOutputs(
  input: IScheduleCalculationInput,
  context: IScheduleCalculationContext,
  times: Map<string, IScheduleTiming>,
) {
  const { graph, calendar } = context;
  return input.items.map((item) => {
    const descendants = graph.leaves(item.id).map((id) => get(times, id));
    // Summary float is limited by its tightest executable descendant, even
    // when another descendant defines an earlier envelope start.
    const totalFloatDays = Math.min(
      ...descendants.map((time) => time.late - time.early),
    );
    const early = Math.min(...descendants.map((time) => time.early));
    const finish = Math.max(...descendants.map((time) => time.finish));
    const timing: IScheduleTiming = {
      early,
      finish,
      late: early + totalFloatDays,
      lateFinish: finish + totalFloatDays,
      free: Math.min(...descendants.map((time) => time.free)),
      driving: [...new Set(descendants.flatMap((time) => time.driving))],
    };
    validateOverrides(item, timing, calendar.indexOf);
    return toOutput(item, timing, calendar.dateAt, totalFloatDays);
  });
}

function validateOverrides(
  item: IScheduleTarget,
  time: IScheduleTiming,
  indexOf: (date: string) => number,
): void {
  if (item.branchedToTaskId) return;
  if (item.manualStart && indexOf(item.manualStart) !== time.early) {
    throw new DomainError('MANUAL_START_CONFLICT', 409, { id: item.id });
  }
  if (item.manualFinish && indexOf(item.manualFinish) !== time.finish) {
    throw new DomainError('MANUAL_FINISH_CONFLICT', 409, { id: item.id });
  }
}

function toOutput(
  item: IScheduleTarget,
  time: IScheduleTiming,
  dateAt: (index: number) => string,
  totalFloatDays: number,
): IScheduledWorkItem {
  return {
    id: item.id,
    kind: item.kind,
    earlyStart: dateAt(time.early),
    earlyFinish: dateAt(time.finish),
    lateStart: dateAt(time.late),
    lateFinish: dateAt(time.lateFinish),
    totalFloatDays,
    freeFloatDays: time.free,
    critical: totalFloatDays <= 0,
    drivingDependencyIds: time.driving,
    warnings: item.branchedToTaskId ? ['BRANCHED_SOURCE_PROJECTION'] : [],
  };
}
