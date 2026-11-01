import type { applyChecklistAction } from '../../workflows/apply-checklist-action.js';

export interface ChecklistActionsOperations {
  applyChecklistAction: typeof applyChecklistAction;
}
