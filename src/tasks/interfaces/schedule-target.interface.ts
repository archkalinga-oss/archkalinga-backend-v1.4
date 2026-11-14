export interface IScheduleTarget {
  id: string;
  kind: 'task' | 'checklist';
  projectId: string;
  parentTaskId?: string;
  branchedToTaskId?: string;
  durationDays: number;
  earliestStart?: string;
  manualStart?: string;
  manualFinish?: string;
}
