import type { updateChecklistEntry } from '../../services/checklists/update-checklist-entry.js';

export interface ChecklistUpdatesOperations {
  updateChecklistEntry: typeof updateChecklistEntry;
}
