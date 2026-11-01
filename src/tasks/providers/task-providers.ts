import { taskReadsProvider } from './tasks/task-reads.provider.js';
import { taskMemberLocksProvider } from './updates/task-member-locks.provider.js';
import { taskUpdatesProvider } from './updates/task-updates.provider.js';
import { taskSubmissionsProvider } from './creation/task-submissions.provider.js';
import { taskStructureProvider } from './structure/task-structure.provider.js';
import { taskReopeningProvider } from './structure/task-reopening.provider.js';
import { checklistBranchingProvider } from './structure/checklist-branching.provider.js';
import { checklistUpdatesProvider } from './checklists/checklist-updates.provider.js';
import { checklistReviewsProvider } from './checklists/checklist-reviews.provider.js';
import { checklistActionsProvider } from './checklists/checklist-actions.provider.js';
import { taskCommentsProvider } from './comments/task-comments.provider.js';
import { taskViewsProvider } from './views/task-views.provider.js';
import { scheduleInputsProvider } from './scheduling/schedule-inputs.provider.js';
import { scheduleCalculationsProvider } from './scheduling/schedule-calculations.provider.js';
import { schedulePlanningProvider } from './scheduling/schedule-planning.provider.js';

/** Explicit task infrastructure and transaction-scoped operation bindings. */
export const taskProviders = [
  taskReadsProvider,
  taskMemberLocksProvider,
  taskUpdatesProvider,
  taskSubmissionsProvider,
  taskStructureProvider,
  taskReopeningProvider,
  checklistBranchingProvider,
  checklistUpdatesProvider,
  checklistReviewsProvider,
  checklistActionsProvider,
  taskCommentsProvider,
  taskViewsProvider,
  scheduleInputsProvider,
  scheduleCalculationsProvider,
  schedulePlanningProvider,
];
