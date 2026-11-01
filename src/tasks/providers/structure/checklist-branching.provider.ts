import type { ChecklistBranchingOperations } from '../../interfaces/providers/checklist-branching.js';
import type { ValueProvider } from '@nestjs/common';
import { branchChecklistEntry } from '../../services/structure/branch-checklist-entry.js';

export const CHECKLIST_BRANCHING = Symbol('CHECKLIST_BRANCHING');

export const checklistBranching: ChecklistBranchingOperations = {
  branchChecklistEntry,
};

export const checklistBranchingProvider: ValueProvider<
  typeof checklistBranching
> = {
  provide: CHECKLIST_BRANCHING,
  useValue: checklistBranching,
};
