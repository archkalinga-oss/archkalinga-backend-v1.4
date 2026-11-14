import { DomainError } from '../../../common/errors/domain-error.js';
import type { ChecklistStage } from '../../enums/checklist-stage.js';

export function checklistStage(value: string | null): ChecklistStage | null {
  if (
    value === null ||
    value === 'TODO' ||
    value === 'IN_PROGRESS' ||
    value === 'IN_REVIEW' ||
    value === 'DONE'
  )
    return value;
  throw new DomainError('INVALID_CHECKLIST_STAGE', 500);
}
