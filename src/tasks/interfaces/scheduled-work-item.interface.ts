export interface IScheduledWorkItem {
  id: string;
  kind: 'task' | 'checklist';
  earlyStart: string;
  earlyFinish: string;
  lateStart: string;
  lateFinish: string;
  totalFloatDays: number;
  freeFloatDays: number;
  critical: boolean;
  drivingDependencyIds: string[];
  warnings: string[];
}
