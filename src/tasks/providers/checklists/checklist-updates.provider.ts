import type { ChecklistUpdatesOperations } from '../../interfaces/providers/checklist-updates.js';
import type { ValueProvider } from '@nestjs/common';
import { updateChecklistEntry } from '../../services/checklists/update-checklist-entry.js';

export const CHECKLIST_UPDATES = Symbol('CHECKLIST_UPDATES');

export const checklistUpdates: ChecklistUpdatesOperations = {
  updateChecklistEntry,
};

export const checklistUpdatesProvider: ValueProvider<typeof checklistUpdates> =
  {
    provide: CHECKLIST_UPDATES,
    useValue: checklistUpdates,
  };
