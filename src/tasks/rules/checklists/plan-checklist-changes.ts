import { DomainError } from '../../../common/errors/domain-error.js';
import type { IChecklistEditPlan } from '../../interfaces/checklist-edit-plan.interface.js';

export function planChecklistChanges(
  existing: readonly { id: string; deletedAt: Date | null }[],
  requested: readonly { id?: string; localId?: string }[],
): IChecklistEditPlan {
  const ids = requested.flatMap((item) => (item.id ? [item.id] : []));
  if (
    new Set(ids).size !== ids.length ||
    new Set(requested.map((item) => item.localId ?? item.id)).size !==
      requested.length
  )
    throw new DomainError('DUPLICATE_LOCAL_ID', 400);
  const selected = new Set(ids);
  const active = existing.filter((row) => !row.deletedAt);
  return {
    removedIds: active
      .filter((row) => !selected.has(row.id))
      .map((row) => row.id),
    preserveRanks:
      active.map((row) => row.id).join(',') ===
      requested.map((item) => item.id ?? '').join(','),
  };
}
