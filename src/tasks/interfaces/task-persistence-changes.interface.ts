import type { ActivityInput } from '../../activity/interfaces/activity-input.js';

export interface ITaskPersistenceChanges {
  taskId: string;
  checklistCount: number;
  activities: ActivityInput[];
}
