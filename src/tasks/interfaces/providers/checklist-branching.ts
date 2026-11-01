import type { branchChecklistEntry } from '../../services/structure/branch-checklist-entry.js';

export interface ChecklistBranchingOperations {
  branchChecklistEntry: typeof branchChecklistEntry;
}
