import type { ChecklistStage } from '../enums/checklist-stage.js';

/** Reviewed UUID workflow/response fields, with no persistence identities or naming conversion. */
export interface IChecklistSnapshot {
  id: string;
  projectId: string;
  taskId: string;
  title: string;
  description: string;
  rank: number;
  statusId: string | undefined;
  effectiveStage: ChecklistStage | null;
  linkedChildTaskId: string | null;
  deletedAt: Date | null;
  durationDays: string | null;
  earliestStartDate: string | null;
  manualStartDate: string | null;
  manualFinishDate: string | null;
  revision: number;
  updatedAt: Date;
  createdAt: Date;
}
