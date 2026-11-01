import type { ChecklistActionsOperations } from '../../interfaces/providers/checklist-actions.js';
import type { ValueProvider } from '@nestjs/common';
import { applyChecklistAction } from '../../workflows/apply-checklist-action.js';

export const CHECKLIST_ACTIONS = Symbol('CHECKLIST_ACTIONS');

export const checklistActions: ChecklistActionsOperations = {
  applyChecklistAction,
};

export const checklistActionsProvider: ValueProvider<typeof checklistActions> =
  {
    provide: CHECKLIST_ACTIONS,
    useValue: checklistActions,
  };
