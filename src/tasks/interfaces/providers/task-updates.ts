import type { applyTaskUpdate } from '../../services/updates/task-updates.js';

export interface TaskUpdatesOperations {
  applyTaskUpdate: typeof applyTaskUpdate;
}
